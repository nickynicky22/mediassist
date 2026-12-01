import type { PoolConnection } from "mysql2/promise";
import { execute } from "../lib/db";

export async function setTotpSecret(userId: string, encryptedSecret: string): Promise<void> {
  await execute("UPDATE users SET totp_secret = ?, totp_enabled_at = NULL WHERE id = ?", [
    encryptedSecret,
    userId,
  ]);
}

export async function enableTotp(userId: string, connection?: PoolConnection): Promise<void> {
  const sql = "UPDATE users SET totp_enabled_at = UTC_TIMESTAMP() WHERE id = ?";
  if (connection) {
    await connection.execute(sql, [userId]);
    return;
  }
  await execute(sql, [userId]);
}

export async function resetMfa(
  userId: string,
  connection?: PoolConnection,
): Promise<void> {
  const clear = "UPDATE users SET totp_secret = NULL, totp_enabled_at = NULL WHERE id = ?";
  const removeCodes = "DELETE FROM mfa_recovery_codes WHERE user_id = ?";

  if (connection) {
    await connection.execute(clear, [userId]);
    await connection.execute(removeCodes, [userId]);
    return;
  }

  await execute(clear, [userId]);
  await execute(removeCodes, [userId]);
}

export async function disableTotp(userId: string): Promise<void> {
  await resetMfa(userId);
}

export async function replaceRecoveryCodes(
  userId: string,
  codeHashes: string[],
  connection?: PoolConnection,
): Promise<void> {
  const remove = "DELETE FROM mfa_recovery_codes WHERE user_id = ?";
  const insert = "INSERT INTO mfa_recovery_codes (user_id, code_hash) VALUES (?, ?)";

  if (connection) {
    await connection.execute(remove, [userId]);
    for (const hash of codeHashes) {
      await connection.execute(insert, [userId, hash]);
    }
    return;
  }

  await execute(remove, [userId]);
  for (const hash of codeHashes) {
    await execute(insert, [userId, hash]);
  }
}

/** Consomme un code de secours : un seul usage, jamais réutilisable. */
export async function consumeRecoveryCode(userId: string, codeHash: string): Promise<boolean> {
  const result = await execute(
    `UPDATE mfa_recovery_codes
     SET used_at = UTC_TIMESTAMP()
     WHERE user_id = ? AND code_hash = ? AND used_at IS NULL`,
    [userId, codeHash],
  );
  return result.affectedRows > 0;
}
