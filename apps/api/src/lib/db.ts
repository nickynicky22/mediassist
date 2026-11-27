import mysql, { type Pool } from "mysql2/promise";
import { env } from "../config/env";

let pool: Pool | null = null;

export function getPool(): Pool | null {
  if (!env.DATABASE_URL) return null;
  if (!pool) {
    pool = mysql.createPool(env.DATABASE_URL);
  }
  return pool;
}

export async function checkDatabase(): Promise<"ok" | "down" | "not_configured"> {
  const current = getPool();
  if (!current) return "not_configured";

  try {
    await Promise.race([
      current.query("SELECT 1"),
      new Promise((_, reject) => setTimeout(() => reject(new Error("database timeout")), 1500)),
    ]);
    return "ok";
  } catch {
    return "down";
  }
}

export async function closeDatabase(): Promise<void> {
  if (!pool) return;
  await pool.end();
  pool = null;
}
