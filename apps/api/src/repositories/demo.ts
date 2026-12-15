import type { PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { execute, query } from "../lib/db";
import type { DocumentType, UserRole, UserStatus } from "../types";

export interface DemoSessionRow extends RowDataPacket {
  id: string;
  user_id: string;
  expires_at: Date;
  revoked_at: Date | null;
  created_at: Date;
}

export interface DemoUserRow extends RowDataPacket {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  token_version: number;
  is_demo: number | boolean;
  created_at: Date;
}

export async function insertDemoUser(
  connection: PoolConnection,
  input: { username: string; email: string },
): Promise<string> {
  const [result] = await connection.execute<ResultSetHeader>(
    `INSERT INTO users
       (username, email, password_hash, role, status, email_verified_at, is_demo)
     VALUES (?, ?, '!demo-disabled', 'patient', 'active', UTC_TIMESTAMP(), 1)`,
    [input.username, input.email],
  );
  return String(result.insertId);
}

export async function insertDemoConsent(
  connection: PoolConnection,
  userId: string,
  documentType: DocumentType,
  version: string,
): Promise<void> {
  await connection.execute(
    `INSERT INTO consents (user_id, document_type, document_version)
     VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE accepted_at = accepted_at`,
    [userId, documentType, version],
  );
}

export async function createDemoSession(
  connection: PoolConnection,
  userId: string,
  expiresAt: Date,
): Promise<string> {
  const [result] = await connection.execute<ResultSetHeader>(
    "INSERT INTO demo_sessions (user_id, expires_at) VALUES (?, ?)",
    [userId, expiresAt],
  );
  return String(result.insertId);
}

export async function findDemoSessionById(id: string): Promise<DemoSessionRow | null> {
  const rows = await query<DemoSessionRow[]>(
    "SELECT * FROM demo_sessions WHERE id = ? LIMIT 1",
    [id],
  );
  return rows[0] ?? null;
}

export async function revokeDemoSession(id: string): Promise<void> {
  await execute(
    "UPDATE demo_sessions SET revoked_at = UTC_TIMESTAMP() WHERE id = ? AND revoked_at IS NULL",
    [id],
  );
}

export async function deleteDemoUser(userId: string): Promise<void> {
  await execute("DELETE FROM users WHERE id = ? AND is_demo = 1", [userId]);
}

/** Nettoyage paresseux : les comptes de démonstration de plus de 24 h sont purgés en cascade. */
export async function purgeOldDemoUsers(): Promise<void> {
  await execute(
    "DELETE FROM users WHERE is_demo = 1 AND created_at < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 DAY)",
  );
}
