import type { RowDataPacket } from "mysql2/promise";
import { query } from "./db";

interface ConfigRow extends RowDataPacket {
  config_value: unknown;
}

/** Lit une valeur de app_config (colonne JSON) avec une valeur de repli sûre. */
export async function getConfig<T>(key: string, fallback: T): Promise<T> {
  const rows = await query<ConfigRow[]>(
    "SELECT config_value FROM app_config WHERE config_key = ? LIMIT 1",
    [key],
  );

  const row = rows[0];
  if (!row) return fallback;

  try {
    const value =
      typeof row.config_value === "string" ? (JSON.parse(row.config_value) as unknown) : row.config_value;
    return value as T;
  } catch {
    return fallback;
  }
}
