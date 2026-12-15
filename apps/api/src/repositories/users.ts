import type { ExecuteValues } from "mysql2";
import type { PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { execute, query } from "../lib/db";
import type { UserRole, UserStatus } from "../types";

export interface UserRow extends RowDataPacket {
  id: string;
  username: string;
  email: string;
  password_hash: string;
  role: UserRole;
  status: UserStatus;
  failed_attempts: number;
  locked_until: Date | null;
  token_version: number;
  is_demo?: number | boolean;
  demo_mode?: string | null;
  is_demo_template?: number | boolean;
  totp_secret: string | null;
  totp_enabled_at: Date | null;
  last_login_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export interface InvitationRow extends RowDataPacket {
  id: string;
  email: string | null;
  code_hash: string;
  created_by: string | null;
  expires_at: Date;
  used_at: Date | null;
  created_at: Date;
}

export interface RefreshTokenRow extends RowDataPacket {
  id: string;
  user_id: string;
  token_hash: string;
  user_agent: string | null;
  ip_hash: string | null;
  expires_at: Date;
  revoked_at: Date | null;
  created_at: Date;
}

export interface PasswordResetRow extends RowDataPacket {
  id: string;
  user_id: string;
  token_hash: string;
  expires_at: Date;
  used_at: Date | null;
  created_at: Date;
}

export interface EmailVerificationRow extends RowDataPacket {
  id: string;
  user_id: string;
  token_hash: string;
  expires_at: Date;
  used_at: Date | null;
}

export interface AdminUserRow extends RowDataPacket {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  created_at: Date;
  last_login_at: Date | null;
  locked_until: Date | null;
}

async function selectOne(
  sql: string,
  params: unknown[],
  connection?: PoolConnection,
): Promise<UserRow | null> {
  if (connection) {
    const [rows] = await connection.query<UserRow[]>(sql, params);
    return rows[0] ?? null;
  }
  const rows = await query<UserRow[]>(sql, params);
  return rows[0] ?? null;
}

export async function findUserByEmail(email: string, connection?: PoolConnection): Promise<UserRow | null> {
  return selectOne("SELECT * FROM users WHERE email = ? LIMIT 1", [email], connection);
}

export async function findUserById(id: string, connection?: PoolConnection): Promise<UserRow | null> {
  return selectOne("SELECT * FROM users WHERE id = ? LIMIT 1", [id], connection);
}

export async function findUserByIdForUpdate(
  connection: PoolConnection,
  id: string,
): Promise<UserRow | null> {
  return selectOne("SELECT * FROM users WHERE id = ? LIMIT 1 FOR UPDATE", [id], connection);
}

export async function insertUser(
  connection: PoolConnection,
  input: {
    username: string;
    email: string;
    passwordHash: string;
    role?: UserRole;
  },
): Promise<string> {
  const [result] = await connection.execute<ResultSetHeader>(
    `INSERT INTO users (username, email, password_hash, role)
     VALUES (?, ?, ?, ?)`,
    [input.username, input.email, input.passwordHash, input.role ?? "patient"],
  );
  return String(result.insertId);
}

export async function markLoginSuccess(userId: string): Promise<void> {
  await execute(
    `UPDATE users
     SET failed_attempts = 0, locked_until = NULL, last_login_at = UTC_TIMESTAMP()
     WHERE id = ?`,
    [userId],
  );
}

export async function markLoginFailure(userId: string): Promise<UserRow | null> {
  await execute(
    `UPDATE users
     SET failed_attempts = failed_attempts + 1,
         locked_until = CASE
           WHEN failed_attempts + 1 >= 5 THEN DATE_ADD(UTC_TIMESTAMP(), INTERVAL 15 MINUTE)
           ELSE locked_until
         END
     WHERE id = ?`,
    [userId],
  );
  return findUserById(userId);
}

export async function updateUserProfile(
  userId: string,
  fields: { username?: string; passwordHash?: string },
  connection?: PoolConnection,
): Promise<void> {
  const assignments: string[] = [];
  const params: unknown[] = [];

  if (fields.username !== undefined) {
    assignments.push("username = ?");
    params.push(fields.username);
  }
  if (fields.passwordHash !== undefined) {
    assignments.push("password_hash = ?");
    params.push(fields.passwordHash);
  }
  if (assignments.length === 0) return;

  const sql = `UPDATE users SET ${assignments.join(", ")} WHERE id = ?`;
  if (connection) {
    await connection.execute(sql, [...params, userId] as ExecuteValues[]);
    return;
  }
  await execute(sql, [...params, userId]);
}

export async function listUsers(limit: number): Promise<AdminUserRow[]> {
  return query<AdminUserRow[]>(
    `SELECT id, username, email, role, status, created_at, last_login_at, locked_until
     FROM users
     WHERE status <> 'deleted' AND is_demo = 0
     ORDER BY id ASC
     LIMIT ?`,
    [limit],
  );
}

export async function updateUserStatus(
  userId: string,
  status: "active" | "suspended",
): Promise<boolean> {
  // Toute suspension ou réactivation invalide les jetons déjà émis.
  const result = await execute(
    `UPDATE users
     SET status = ?, token_version = token_version + 1
     WHERE id = ? AND status <> 'deleted'`,
    [status, userId],
  );
  return result.affectedRows > 0;
}

export async function bumpTokenVersion(
  userId: string,
  connection?: PoolConnection,
): Promise<void> {
  const sql = "UPDATE users SET token_version = token_version + 1 WHERE id = ?";
  if (connection) {
    await connection.execute(sql, [userId]);
    return;
  }
  await execute(sql, [userId]);
}

export async function insertInvitation(input: {
  email: string | null;
  codeHash: string;
  createdBy: string | null;
  expiresAt: Date;
}): Promise<string> {
  const result = await execute(
    `INSERT INTO invitations (email, code_hash, created_by, expires_at)
     VALUES (?, ?, ?, ?)`,
    [input.email, input.codeHash, input.createdBy, input.expiresAt],
  );
  return String(result.insertId);
}

export async function deleteUser(userId: string): Promise<boolean> {
  const result = await execute("DELETE FROM users WHERE id = ?", [userId]);
  return result.affectedRows > 0;
}

export async function findInvitationForUpdate(
  connection: PoolConnection,
  codeHash: string,
): Promise<InvitationRow | null> {
  const [rows] = await connection.query<InvitationRow[]>(
    `SELECT * FROM invitations
     WHERE code_hash = ? AND used_at IS NULL AND expires_at > UTC_TIMESTAMP()
     LIMIT 1 FOR UPDATE`,
    [codeHash],
  );
  return rows[0] ?? null;
}

export async function markInvitationUsed(connection: PoolConnection, invitationId: string): Promise<boolean> {
  const [result] = await connection.execute<ResultSetHeader>(
    "UPDATE invitations SET used_at = UTC_TIMESTAMP() WHERE id = ? AND used_at IS NULL",
    [invitationId],
  );
  return result.affectedRows > 0;
}

export async function createRefreshToken(
  connection: PoolConnection,
  input: {
    userId: string;
    tokenHash: string;
    userAgent: string | null;
    ipHash: string | null;
    expiresAt: Date;
  },
): Promise<void> {
  await connection.execute(
    `INSERT INTO refresh_tokens (user_id, token_hash, user_agent, ip_hash, expires_at)
     VALUES (?, ?, ?, ?, ?)`,
    [input.userId, input.tokenHash, input.userAgent, input.ipHash, input.expiresAt],
  );
}

export async function findRefreshTokenForUpdate(
  connection: PoolConnection,
  tokenHash: string,
): Promise<RefreshTokenRow | null> {
  const [rows] = await connection.query<RefreshTokenRow[]>(
    "SELECT * FROM refresh_tokens WHERE token_hash = ? LIMIT 1 FOR UPDATE",
    [tokenHash],
  );
  return rows[0] ?? null;
}

export async function findRefreshTokenByHash(tokenHash: string): Promise<RefreshTokenRow | null> {
  const rows = await query<RefreshTokenRow[]>(
    "SELECT * FROM refresh_tokens WHERE token_hash = ? LIMIT 1",
    [tokenHash],
  );
  return rows[0] ?? null;
}

export async function revokeRefreshToken(
  connection: PoolConnection,
  tokenId: string,
): Promise<void> {
  await connection.execute(
    "UPDATE refresh_tokens SET revoked_at = UTC_TIMESTAMP() WHERE id = ? AND revoked_at IS NULL",
    [tokenId],
  );
}

export async function revokeAllRefreshTokens(
  userId: string,
  connection?: PoolConnection,
): Promise<void> {
  const sql = "UPDATE refresh_tokens SET revoked_at = UTC_TIMESTAMP() WHERE user_id = ? AND revoked_at IS NULL";
  if (connection) {
    await connection.execute(sql, [userId]);
    return;
  }
  await execute(sql, [userId]);
}

export async function createPasswordResetToken(
  connection: PoolConnection,
  input: { userId: string; tokenHash: string; expiresAt: Date },
): Promise<void> {
  await connection.execute(
    "UPDATE password_reset_tokens SET used_at = UTC_TIMESTAMP() WHERE user_id = ? AND used_at IS NULL",
    [input.userId],
  );
  await connection.execute(
    "INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES (?, ?, ?)",
    [input.userId, input.tokenHash, input.expiresAt],
  );
}

export async function findPasswordResetForUpdate(
  connection: PoolConnection,
  tokenHash: string,
): Promise<PasswordResetRow | null> {
  const [rows] = await connection.query<PasswordResetRow[]>(
    `SELECT * FROM password_reset_tokens
     WHERE token_hash = ? AND used_at IS NULL AND expires_at > UTC_TIMESTAMP()
     LIMIT 1 FOR UPDATE`,
    [tokenHash],
  );
  return rows[0] ?? null;
}

export async function markPasswordResetUsed(
  connection: PoolConnection,
  tokenId: string,
): Promise<void> {
  await connection.execute(
    "UPDATE password_reset_tokens SET used_at = UTC_TIMESTAMP() WHERE id = ?",
    [tokenId],
  );
}

// ---------------------------------------------------------------------------
// Vérification de l'adresse email
// ---------------------------------------------------------------------------

export async function createEmailVerificationToken(
  connection: PoolConnection,
  input: { userId: string; tokenHash: string; expiresAt: Date },
): Promise<void> {
  // Les liens déjà envoyés restent valables jusqu'à leur expiration : un
  // renvoi ne doit pas invalider l'email que l'utilisateur vient d'ouvrir.
  // Chaque jeton reste à usage unique (consommé à la confirmation).
  await connection.execute(
    "INSERT INTO email_verification_tokens (user_id, token_hash, expires_at) VALUES (?, ?, ?)",
    [input.userId, input.tokenHash, input.expiresAt],
  );
}

export async function findEmailVerificationForUpdate(
  connection: PoolConnection,
  tokenHash: string,
): Promise<EmailVerificationRow | null> {
  const [rows] = await connection.query<EmailVerificationRow[]>(
    `SELECT id, user_id, token_hash, expires_at, used_at
     FROM email_verification_tokens
     WHERE token_hash = ? AND used_at IS NULL AND expires_at > UTC_TIMESTAMP()
     LIMIT 1 FOR UPDATE`,
    [tokenHash],
  );
  return rows[0] ?? null;
}

export async function markEmailVerificationUsed(
  connection: PoolConnection,
  tokenId: string,
): Promise<void> {
  await connection.execute(
    "UPDATE email_verification_tokens SET used_at = UTC_TIMESTAMP() WHERE id = ? AND used_at IS NULL",
    [tokenId],
  );
}

export async function markEmailVerified(userId: string): Promise<void> {
  await execute(
    "UPDATE users SET email_verified_at = UTC_TIMESTAMP() WHERE id = ? AND email_verified_at IS NULL",
    [userId],
  );
}

export interface UnverifiedUserRow extends RowDataPacket {
  id: string;
  email: string;
  created_at: Date;
}

/**
 * Comptes jamais confirmés, du plus ancien au plus récent : sert au rattrapage
 * des inscriptions dont l'email de vérification n'est jamais parti.
 */
export async function listUnverifiedUsers(limit: number, before?: Date): Promise<UnverifiedUserRow[]> {
  const rows = await query<UnverifiedUserRow[]>(
    `SELECT id, email, created_at
       FROM users
      WHERE email_verified_at IS NULL
        AND status = 'active'
        ${before ? "AND created_at <= ?" : ""}
      ORDER BY created_at ASC
      LIMIT ?`,
    before ? [before, limit] : [limit],
  );
  return rows;
}

export async function findUnverifiedUserByEmail(email: string): Promise<UserRow | null> {
  const rows = await query<UserRow[]>(
    "SELECT * FROM users WHERE email = ? AND email_verified_at IS NULL AND status = 'active' AND is_demo = 0 LIMIT 1",
    [email],
  );
  return rows[0] ?? null;
}
