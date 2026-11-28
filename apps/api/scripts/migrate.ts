import { existsSync, readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { RowDataPacket } from "mysql2/promise";
import "dotenv/config";
import { connect, repositoryRoot, requireDatabaseUrl } from "./db-connection";

const BASELINE = "001_init";
const MIGRATIONS_KEY = "schema_migrations";
const root = repositoryRoot();
const schemaPath = resolve(root, "db/schema.sql");
const migrationsPath = resolve(root, "db/migrations");

function stripDatabaseStatements(sql: string): string {
  return sql
    .replace(/CREATE DATABASE[\s\S]*?;/gi, "")
    .replace(/^\s*USE\s+[A-Za-z0-9_]+\s*;/gim, "");
}

async function readApplied(connection: Awaited<ReturnType<typeof connect>>): Promise<string[]> {
  const [rows] = await connection.query<RowDataPacket[]>(
    "SELECT config_value FROM app_config WHERE config_key = ? LIMIT 1",
    [MIGRATIONS_KEY],
  );

  const raw = rows[0]?.config_value as unknown;
  if (!raw) return [];

  try {
    const parsed = typeof raw === "string" ? (JSON.parse(raw) as unknown) : raw;
    return Array.isArray(parsed) ? parsed.filter((value): value is string => typeof value === "string") : [];
  } catch {
    return [];
  }
}

async function main(): Promise<void> {
  const connection = await connect(requireDatabaseUrl(), true);

  try {
    const [existing] = await connection.query<RowDataPacket[]>(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = DATABASE() AND table_name = 'users' LIMIT 1`,
    );

    let applied: string[] = [];

    if (existing.length === 0) {
      const schema = stripDatabaseStatements(readFileSync(schemaPath, "utf8"));
      await connection.query(schema);
      applied.push(BASELINE);
      console.log(`✓ Schéma initial appliqué (${BASELINE})`);
    } else {
      applied = await readApplied(connection);
      if (!applied.includes(BASELINE)) {
        applied.push(BASELINE);
        console.log(`✓ Schéma existant marqué comme ${BASELINE}`);
      }
    }

    const files = existsSync(migrationsPath)
      ? readdirSync(migrationsPath).filter((file) => file.endsWith(".sql")).sort()
      : [];

    for (const file of files) {
      const version = file.replace(/\.sql$/, "");
      if (applied.includes(version)) continue;

      await connection.query(readFileSync(resolve(migrationsPath, file), "utf8"));
      applied.push(version);
      console.log(`✓ Migration appliquée : ${version}`);
    }

    const serialized = JSON.stringify(applied);
    await connection.execute(
      `INSERT INTO app_config (config_key, config_value, description)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE config_value = ?`,
      [MIGRATIONS_KEY, serialized, "Migrations SQL appliquées", serialized],
    );

    console.log(`Migrations à jour : ${applied.join(", ")}`);
  } finally {
    await connection.end();
  }
}

main().catch((error: unknown) => {
  console.error("Migration impossible :", error instanceof Error ? error.message : error);
  process.exit(1);
});
