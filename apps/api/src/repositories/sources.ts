import type { RowDataPacket } from "mysql2/promise";
import { query } from "../lib/db";

export interface ApprovedSourceRow extends RowDataPacket {
  id: string;
  title: string;
  publisher: string;
  url: string;
}

export async function findApprovedSourcesByIds(ids: string[]): Promise<ApprovedSourceRow[]> {
  const unique = [...new Set(ids.filter((id) => /^\d+$/.test(id)))];
  if (unique.length === 0) return [];

  const placeholders = unique.map(() => "?").join(", ");
  return query<ApprovedSourceRow[]>(
    `SELECT id, title, publisher, url
     FROM sources
     WHERE validation_status = 'approved' AND id IN (${placeholders})`,
    unique,
  );
}
