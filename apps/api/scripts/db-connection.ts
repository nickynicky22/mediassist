import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import mysql, { type Connection } from "mysql2/promise";

/** Racine du dépôt, quel que soit le répertoire de lancement (racine ou workspace). */
export function repositoryRoot(start = process.cwd()): string {
  let current = resolve(start);

  for (;;) {
    if (existsSync(resolve(current, "db/schema.sql"))) return current;
    const parent = dirname(current);
    if (parent === current) {
      throw new Error("Racine du dépôt introuvable : db/schema.sql est absent.");
    }
    current = parent;
  }
}

export interface DatabaseConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
}

export function parseDatabaseUrl(raw: string): DatabaseConfig {
  const url = new URL(raw);
  const database = url.pathname.replace(/^\//, "");

  if (!database) {
    throw new Error("L'URL de base de données doit contenir un nom de base.");
  }

  return {
    host: url.hostname,
    port: url.port ? Number(url.port) : 3306,
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database,
  };
}

export function requireDatabaseUrl(name = "DATABASE_URL"): string {
  const value = process.env[name];
  if (!value) {
    console.error(`Variable ${name} manquante. Renseignez apps/api/.env.`);
    process.exit(1);
  }
  return value;
}

function isLoopbackHost(host: string): boolean {
  return host === "127.0.0.1" || host === "localhost" || host === "::1" || host === "[::1]";
}

export async function connect(rawUrl: string, multipleStatements = false): Promise<Connection> {
  const config = parseDatabaseUrl(rawUrl);
  const useSsl = process.env.DATABASE_SSL === "true";
  return mysql.createConnection({
    ...config,
    multipleStatements,
    timezone: "Z",
    supportBigNumbers: true,
    bigNumberStrings: true,
    charset: "utf8mb4",
    // Base distante (TiDB Cloud…) : TLS obligatoire, vérifié avec les CA système.
    ...(useSsl ? { ssl: { minVersion: "TLSv1.2" as const, rejectUnauthorized: true } } : {}),
    // MySQL 8.4 (caching_sha2_password) sans TLS : autorisé sur la boucle locale
    // uniquement (développement, migrations et tests).
    ...(!useSsl && isLoopbackHost(config.host) ? { allowPublicKeyRetrieval: true } : {}),
  });
}
