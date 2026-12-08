import type { RowDataPacket } from "mysql2/promise";
import { query } from "./db";

interface ConfigRow extends RowDataPacket {
  config_value: unknown;
}

/**
 * Clés dont l'environnement peut forcer la valeur. Utile en production : Render
 * ne donne pas d'accès direct à la base hébergée, la bascule se fait par
 * variable d'environnement, sans redéploiement du code.
 */
const ENV_OVERRIDES: Record<string, { name: string; allowed: readonly string[] }> = {
  ai_mode: { name: "AI_MODE", allowed: ["simulated", "real"] },
};

/** Lit une valeur de app_config (colonne JSON) avec une valeur de repli sûre. */
export async function getConfig<T>(key: string, fallback: T): Promise<T> {
  const override = ENV_OVERRIDES[key];
  if (override) {
    const value = process.env[override.name];
    if (value && override.allowed.includes(value)) return value as T;
  }

  const rows = await query<ConfigRow[]>(
    "SELECT config_value FROM app_config WHERE config_key = ? LIMIT 1",
    [key],
  );

  const row = rows[0];
  if (!row) return fallback;

  if (typeof row.config_value !== "string") {
    return row.config_value as T;
  }

  // mysql2 décode déjà les colonnes JSON : une chaîne peut donc être la valeur
  // elle-même, et non du JSON brut. On ne re-parse que si c'est du JSON valide.
  try {
    return JSON.parse(row.config_value) as T;
  } catch {
    return row.config_value as T;
  }
}
