import type { RowDataPacket } from "mysql2/promise";
import { execute, query } from "../lib/db";

export interface MetricsRow extends RowDataPacket {
  users_total: number;
  users_active: number;
  users_suspended: number;
  conversations_total: number;
  messages_total: number;
  questions_today: number;
  emergencies_7d: number;
  messages_blocked: number;
  sources_approved: number;
}

export interface UsageRow extends RowDataPacket {
  user_id: string;
  slot: number | null;
  username: string;
  email: string;
  request_count: number;
}

export interface AuditLogRow extends RowDataPacket {
  id: string;
  actor_id: string | null;
  actor_username: string | null;
  action: string;
  resource_type: string | null;
  resource_id: string | null;
  metadata: unknown;
  created_at: Date;
}

export interface ConfigRow extends RowDataPacket {
  config_key: string;
  config_value: unknown;
  updated_at: Date;
}

export async function getMetrics(): Promise<MetricsRow> {
  const rows = await query<MetricsRow[]>(
    `SELECT
       (SELECT COUNT(*) FROM users WHERE status <> 'deleted') AS users_total,
       (SELECT COUNT(*) FROM users WHERE status = 'active') AS users_active,
       (SELECT COUNT(*) FROM users WHERE status = 'suspended') AS users_suspended,
       (SELECT COUNT(*) FROM conversations) AS conversations_total,
       (SELECT COUNT(*) FROM messages) AS messages_total,
       (SELECT COALESCE(SUM(request_count), 0) FROM usage_limits WHERE period_date = UTC_DATE())
         AS questions_today,
       (SELECT COUNT(*) FROM emergency_events
         WHERE shown_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 7 DAY)) AS emergencies_7d,
       (SELECT COUNT(*) FROM messages WHERE status = 'blocked') AS messages_blocked,
       (SELECT COUNT(*) FROM sources WHERE validation_status = 'approved') AS sources_approved`,
  );

  const row = rows[0];
  if (!row) {
    throw new Error("Les métriques n'ont pas pu être calculées.");
  }
  return row;
}

export async function listUsage(date: string, limit: number): Promise<UsageRow[]> {
  return query<UsageRow[]>(
    `SELECT u.id AS user_id, u.slot, u.username, u.email,
            COALESCE(l.request_count, 0) AS request_count
     FROM users u
     LEFT JOIN usage_limits l ON l.user_id = u.id AND l.period_date = ?
     WHERE u.status <> 'deleted'
     ORDER BY u.slot IS NULL, u.slot ASC, u.id ASC
     LIMIT ?`,
    [date, limit],
  );
}

export async function listAuditLogs(limit: number): Promise<AuditLogRow[]> {
  return query<AuditLogRow[]>(
    `SELECT a.id, a.actor_id, u.username AS actor_username, a.action,
            a.resource_type, a.resource_id, a.metadata, a.created_at
     FROM audit_logs a
     LEFT JOIN users u ON u.id = a.actor_id
     ORDER BY a.id DESC
     LIMIT ?`,
    [limit],
  );
}

export async function listConfig(): Promise<ConfigRow[]> {
  return query<ConfigRow[]>(
    `SELECT config_key, config_value, updated_at
     FROM app_config
     WHERE config_key <> 'schema_migrations'
     ORDER BY config_key`,
  );
}

export async function upsertConfig(
  key: string,
  value: unknown,
  adminId: string,
): Promise<void> {
  await execute(
    `INSERT INTO app_config (config_key, config_value, updated_by)
     VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE config_value = VALUES(config_value),
       updated_by = VALUES(updated_by), updated_at = UTC_TIMESTAMP()`,
    [key, JSON.stringify(value), adminId],
  );
}
