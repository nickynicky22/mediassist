import type { ResultSetHeader } from "mysql2/promise";
import "dotenv/config";
import { connect, requireDatabaseUrl } from "./db-connection";

const STATEMENTS: Array<{ label: string; sql: string }> = [
  {
    label: "rate_limits",
    sql: "DELETE FROM rate_limits WHERE window_start < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 DAY)",
  },
  {
    label: "refresh_tokens",
    sql: `DELETE FROM refresh_tokens
          WHERE expires_at < UTC_TIMESTAMP()
             OR (revoked_at IS NOT NULL AND revoked_at < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 30 DAY))`,
  },
  {
    label: "password_reset_tokens",
    sql: `DELETE FROM password_reset_tokens
          WHERE expires_at < UTC_TIMESTAMP() OR used_at IS NOT NULL`,
  },
  {
    label: "invitations",
    sql: `DELETE FROM invitations
          WHERE expires_at < UTC_TIMESTAMP()
             OR (used_at IS NOT NULL AND used_at < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 7 DAY))`,
  },
  {
    label: "audit_logs",
    sql: "DELETE FROM audit_logs WHERE created_at < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 90 DAY)",
  },
  {
    label: "emergency_events",
    sql: "DELETE FROM emergency_events WHERE shown_at < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 90 DAY)",
  },
];

/**
 * Rétention des conversations : désactivée par défaut (0). Une valeur positive
 * supprime les conversations inactives depuis ce nombre de jours, et leurs
 * messages par cascade.
 */
const conversationRetentionDays = Number(process.env.RETENTION_CONVERSATION_DAYS ?? "0");
if (Number.isInteger(conversationRetentionDays) && conversationRetentionDays > 0) {
  STATEMENTS.push({
    label: "conversations",
    sql: `DELETE FROM conversations
          WHERE updated_at < DATE_SUB(UTC_TIMESTAMP(), INTERVAL ${conversationRetentionDays} DAY)`,
  });
}

async function main(): Promise<void> {
  const connection = await connect(requireDatabaseUrl());

  try {
    for (const statement of STATEMENTS) {
      const [result] = await connection.query<ResultSetHeader>(statement.sql);
      console.log(`${statement.label} : ${result.affectedRows} ligne(s) supprimée(s)`);
    }
    console.log("Purge de rétention terminée.");
  } finally {
    await connection.end();
  }
}

main().catch((error: unknown) => {
  console.error("Purge impossible :", error instanceof Error ? error.message : error);
  process.exit(1);
});
