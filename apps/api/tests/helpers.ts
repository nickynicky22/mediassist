import { createHash, randomUUID } from "node:crypto";
import type { Express } from "express";
import request from "supertest";
import type { RowDataPacket } from "mysql2/promise";
import { execute, getPool, query } from "../src/lib/db";
import { hashPassword } from "../src/lib/password";
import { DOCUMENTS } from "../src/config/documents";
import type { DocumentType, UserRole } from "../src/types";

export const TEST_PASSWORD = "Test-password-2026";

const TABLES = [
  "message_sources",
  "feedback",
  "emergency_events",
  "messages",
  "conversations",
  "consents",
  "usage_limits",
  "audit_logs",
  "refresh_tokens",
  "password_reset_tokens",
  "invitations",
  "sources",
  "users",
  "app_config",
];

export interface TestSession {
  access_token: string;
  refresh_token: string;
  user: {
    id: string;
    username: string;
    email: string;
    role: UserRole;
    status: "active" | "suspended";
    created_at: string;
  };
  email: string;
  password: string;
}

export function sha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function bearer(token: string): string {
  return `Bearer ${token}`;
}

export async function resetDatabase(): Promise<void> {
  const pool = getPool();
  if (!pool) throw new Error("Base de test non configurée.");

  const connection = await pool.getConnection();
  try {
    await connection.query("SET FOREIGN_KEY_CHECKS = 0");
    for (const table of TABLES) {
      await connection.query(`TRUNCATE TABLE \`${table}\``);
    }
    await connection.query("SET FOREIGN_KEY_CHECKS = 1");
  } finally {
    connection.release();
  }

  const defaults: Array<[string, string, string]> = [
    ["ai_enabled", "true", "Interrupteur général du chatbot"],
    ["ai_mode", '"simulated"', "Mode du chat : simulated ou real"],
    ["ai_model", "null", "Modèle retenu"],
    ["ai_temperature", "0.2", "Température de génération"],
    ["daily_question_quota", "20", "Questions par utilisateur et par jour"],
    ["max_users", "3", "Nombre de comptes du pilote"],
    ["emergency_numbers", "{}", "Numéros d'urgence par pays"],
    ["prompt_version", '"1.0.0"', "Version du prompt système"],
  ];

  for (const [key, value, description] of defaults) {
    await execute(
      "INSERT INTO app_config (config_key, config_value, description) VALUES (?, ?, ?)",
      [key, value, description],
    );
  }
}

export async function createInvitation(code: string, email: string | null = null): Promise<void> {
  await execute(
    `INSERT INTO invitations (email, code_hash, expires_at)
     VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 7 DAY))`,
    [email, sha256(code)],
  );
}

export async function registerUser(
  app: Express,
  options: { email?: string; username?: string; invitationCode?: string } = {},
): Promise<TestSession> {
  const email = options.email ?? `user-${randomUUID()}@example.test`;
  const invitationCode = options.invitationCode ?? `invitation-${randomUUID()}`;
  await createInvitation(invitationCode);

  const response = await request(app).post("/api/v1/auth/register").send({
    invitation_code: invitationCode,
    username: options.username ?? "Test User",
    email,
    password: TEST_PASSWORD,
  });

  if (response.status !== 201) {
    throw new Error(`Inscription de test impossible : ${response.status} ${JSON.stringify(response.body)}`);
  }

  return { ...(response.body as Omit<TestSession, "email" | "password">), email, password: TEST_PASSWORD };
}

export async function acceptConsents(
  app: Express,
  accessToken: string,
  types: DocumentType[] = ["medical_disclaimer"],
): Promise<void> {
  for (const type of types) {
    const response = await request(app)
      .post("/api/v1/consents")
      .set("Authorization", bearer(accessToken))
      .send({ document_type: type, document_version: DOCUMENTS[type].version });

    if (response.status !== 201) {
      throw new Error(`Consentement impossible : ${response.status} ${JSON.stringify(response.body)}`);
    }
  }
}

export async function registerWithConsent(app: Express): Promise<TestSession> {
  const session = await registerUser(app);
  await acceptConsents(app, session.access_token);
  return session;
}

export async function createDirectUser(input: {
  slot: number;
  email: string;
  role?: UserRole;
  password?: string;
}): Promise<string> {
  const passwordHash = await hashPassword(input.password ?? TEST_PASSWORD);
  const result = await execute(
    `INSERT INTO users (slot, username, email, password_hash, role)
     VALUES (?, ?, ?, ?, ?)`,
    [input.slot, `User ${input.slot}`, input.email, passwordHash, input.role ?? "patient"],
  );
  return String(result.insertId);
}

export async function countRows(table: string): Promise<number> {
  const rows = await query<(RowDataPacket & { total: number | string })[]>(
    `SELECT COUNT(*) AS total FROM \`${table}\``,
  );
  return Number(rows[0]?.total ?? 0);
}
