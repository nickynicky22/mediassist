import type { PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { execute, query } from "../lib/db";
import type { DemoMode, DocumentType, UserRole, UserStatus } from "../types";

export interface DemoSessionRow extends RowDataPacket {
  id: string;
  user_id: string;
  mode: DemoMode;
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
  demo_mode: DemoMode | null;
  is_demo_template: number | boolean;
  created_at: Date;
}

export async function insertDemoUser(
  connection: PoolConnection,
  input: { username: string; email: string; mode: DemoMode; isTemplate?: boolean },
): Promise<string> {
  const [result] = await connection.execute<ResultSetHeader>(
    `INSERT INTO users
       (username, email, password_hash, role, status, email_verified_at,
        is_demo, demo_mode, is_demo_template)
     VALUES (?, ?, '!demo-disabled', 'patient', 'active', UTC_TIMESTAMP(), 1, ?, ?)`,
    [input.username, input.email, input.mode, input.isTemplate ? 1 : 0],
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
  mode: DemoMode,
): Promise<string> {
  const [result] = await connection.execute<ResultSetHeader>(
    "INSERT INTO demo_sessions (user_id, mode, expires_at) VALUES (?, ?, ?)",
    [userId, mode, expiresAt],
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
  await execute("DELETE FROM users WHERE id = ? AND is_demo = 1 AND is_demo_template = 0", [
    userId,
  ]);
}

export async function findDemoTemplateByEmail(email: string): Promise<DemoUserRow | null> {
  const rows = await query<DemoUserRow[]>(
    `SELECT * FROM users
     WHERE email = ? AND is_demo = 1 AND is_demo_template = 1 AND demo_mode = 'quick'
     LIMIT 1`,
    [email],
  );
  return rows[0] ?? null;
}

export async function deleteDemoTemplate(email: string): Promise<void> {
  await execute("DELETE FROM users WHERE email = ? AND is_demo = 1 AND is_demo_template = 1", [
    email,
  ]);
}

/** Nettoyage paresseux : seuls les comptes jetables de plus de 24 h sont purgés. */
export async function purgeOldDemoUsers(): Promise<void> {
  await execute(
    `DELETE FROM users
     WHERE is_demo = 1
       AND is_demo_template = 0
       AND created_at < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 DAY)`,
  );
}
