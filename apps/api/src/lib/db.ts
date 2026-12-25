import mysql, {
  type Pool,
  type PoolConnection,
  type ResultSetHeader,
  type RowDataPacket,
} from "mysql2/promise";
import type { ExecuteValues } from "mysql2";
import { env } from "../config/env";

let pool: Pool | null = null;

/** Borne l'attente d'une requête : un MySQL figé ne bloque pas la requête HTTP. */
const QUERY_TIMEOUT_MS = 10_000;

function withQueryTimeout<T>(operation: Promise<T>): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(Object.assign(new Error("query timeout"), { code: "ETIMEDOUT" }));
    }, QUERY_TIMEOUT_MS);
  });

  return Promise.race([operation, timeout]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

function isLoopbackHost(host: string): boolean {
  return host === "127.0.0.1" || host === "localhost" || host === "::1" || host === "[::1]";
}

function buildPool(uri: string): Pool {
  const url = new URL(uri);
  const database = url.pathname.replace(/^\//, "");

  if (!database) {
    throw new Error("DATABASE_URL doit contenir un nom de base.");
  }

  return mysql.createPool({
    host: url.hostname,
    port: url.port ? Number(url.port) : 3306,
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    connectTimeout: 5000,
    timezone: "Z",
    supportBigNumbers: true,
    bigNumberStrings: true,
    charset: "utf8mb4",
    // Base distante (TiDB Cloud, etc.) : TLS obligatoire, vérifié avec les CA système.
    ...(env.DATABASE_SSL ? { ssl: { minVersion: "TLSv1.2" as const, rejectUnauthorized: true } } : {}),
    // MySQL 8.4 authentifie en caching_sha2_password : sans TLS, mysql2 refuse
    // de récupérer la clé RSA publique du serveur. On ne l'autorise que sur la
    // boucle locale (développement et tests) ; une base distante sans TLS reste
    // refusée plutôt que d'accepter une clé substituée par un attaquant réseau.
    ...(!env.DATABASE_SSL && isLoopbackHost(url.hostname)
      ? { allowPublicKeyRetrieval: true }
      : {}),
  });
}

export function getPool(): Pool | null {
  if (!env.DATABASE_URL) return null;
  if (!pool) {
    pool = buildPool(env.DATABASE_URL);
  }
  return pool;
}

function requirePool(): Pool {
  const current = getPool();
  if (!current) {
    throw new Error("DATABASE_URL n'est pas configurée.");
  }
  return current;
}

export async function query<T extends RowDataPacket[]>(
  sql: string,
  params: unknown[] = [],
): Promise<T> {
  const [rows] = await withQueryTimeout(requirePool().query<T>(sql, params));
  return rows;
}

export async function execute(sql: string, params: unknown[] = []): Promise<ResultSetHeader> {
  // Tous les paramètres sont des scalaires SQL contrôlés par l'application.
  const [result] = await withQueryTimeout(
    requirePool().execute<ResultSetHeader>(sql, params as ExecuteValues[]),
  );
  return result;
}

export async function withTransaction<T>(handler: (connection: PoolConnection) => Promise<T>): Promise<T> {
  const connection = await requirePool().getConnection();

  try {
    await connection.beginTransaction();
    const result = await handler(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export function isDuplicateKey(error: unknown, key?: string): boolean {
  if (typeof error !== "object" || error === null) return false;
  const candidate = error as { code?: string; message?: string };
  if (candidate.code !== "ER_DUP_ENTRY") return false;
  return key ? (candidate.message ?? "").includes(key) : true;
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
