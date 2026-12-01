import type { RowDataPacket } from "mysql2/promise";
import { getPool } from "./db";

/**
 * Verrou nommé MySQL : il est partagé par toutes les instances qui utilisent la
 * même base et se libère tout seul si la connexion tombe. Contrairement à un
 * `Set` en mémoire, il protège aussi un déploiement multi-processus.
 */
export async function withNamedLock<T>(
  name: string,
  busyError: Error,
  handler: () => Promise<T>,
): Promise<T> {
  const pool = getPool();
  if (!pool) return handler();

  const connection = await pool.getConnection();
  let acquired = false;

  try {
    const [rows] = await connection.query<RowDataPacket[]>(
      "SELECT GET_LOCK(?, 0) AS acquired",
      [name],
    );
    acquired = Number(rows[0]?.acquired) === 1;

    if (!acquired) throw busyError;

    return await handler();
  } finally {
    if (acquired) {
      try {
        await connection.query("SELECT RELEASE_LOCK(?)", [name]);
      } catch {
        // La connexion est de toute façon rendue au pool juste après.
      }
    }
    connection.release();
  }
}
