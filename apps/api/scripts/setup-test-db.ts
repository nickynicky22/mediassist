import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { RowDataPacket } from "mysql2/promise";
import "dotenv/config";
import { connect, repositoryRoot } from "./db-connection";

const DEFAULT_TEST_DATABASE_URL =
  "mysql://mediassist:mediassist@127.0.0.1:13306/mediassist_test";

const schemaPath = resolve(repositoryRoot(), "db/schema.sql");

async function main(): Promise<void> {
  const url = process.env.TEST_DATABASE_URL ?? DEFAULT_TEST_DATABASE_URL;
  const connection = await connect(url, true);

  try {
    const [existing] = await connection.query<RowDataPacket[]>(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = DATABASE() AND table_name = 'users' LIMIT 1`,
    );

    if (existing.length > 0) {
      console.log("Base de test déjà initialisée, rien à faire.");
      return;
    }

    const schema = readFileSync(schemaPath, "utf8")
      .replace(/CREATE DATABASE[\s\S]*?;/gi, "")
      .replace(/^\s*USE\s+[A-Za-z0-9_]+\s*;/gim, "");

    await connection.query(schema);
    console.log("Base de test initialisée (16 tables).");
  } finally {
    await connection.end();
  }
}

main().catch((error: unknown) => {
  console.error(
    "Initialisation de la base de test impossible :",
    error instanceof Error ? error.message : error,
  );
  process.exit(1);
});
