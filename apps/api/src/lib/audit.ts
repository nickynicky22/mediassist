import { execute } from "./db";
import { logger } from "./logger";

export interface AuditEntry {
  actorId: string | null;
  action: string;
  resourceType?: string | null;
  resourceId?: string | null;
  ipHash?: string | null;
  metadata?: Record<string, unknown> | null;
}

/**
 * Trace technique. Ne contient jamais de message, d'email, de token
 * ni de contenu médical.
 */
export async function audit(entry: AuditEntry): Promise<void> {
  try {
    await execute(
      `INSERT INTO audit_logs (actor_id, action, resource_type, resource_id, ip_hash, metadata)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        entry.actorId,
        entry.action,
        entry.resourceType ?? null,
        entry.resourceId ?? null,
        entry.ipHash ?? null,
        entry.metadata ? JSON.stringify(entry.metadata) : null,
      ],
    );
  } catch (error) {
    logger.error({ err: error, action: entry.action }, "audit_write_failed");
  }
}
