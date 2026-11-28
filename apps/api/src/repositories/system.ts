import type { RowDataPacket } from "mysql2/promise";
import { execute, query } from "../lib/db";
import type { DocumentType } from "../types";

export interface ConsentRow extends RowDataPacket {
  id: string;
  user_id: string;
  document_type: DocumentType;
  document_version: string;
  accepted_at: Date;
  ip_hash: string | null;
}

export async function listConsentsForUser(userId: string): Promise<ConsentRow[]> {
  return query<ConsentRow[]>(
    `SELECT * FROM consents
     WHERE user_id = ?
     ORDER BY document_type ASC, accepted_at DESC`,
    [userId],
  );
}

export async function hasConsent(
  userId: string,
  documentType: DocumentType,
  version: string,
): Promise<boolean> {
  const rows = await query<(RowDataPacket & { present: number })[]>(
    `SELECT 1 AS present FROM consents
     WHERE user_id = ? AND document_type = ? AND document_version = ?
     LIMIT 1`,
    [userId, documentType, version],
  );
  return rows.length > 0;
}

export async function upsertConsent(
  userId: string,
  documentType: DocumentType,
  version: string,
  ipHash: string | null,
): Promise<void> {
  await execute(
    `INSERT INTO consents (user_id, document_type, document_version, ip_hash)
     VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE accepted_at = accepted_at`,
    [userId, documentType, version, ipHash],
  );
}
