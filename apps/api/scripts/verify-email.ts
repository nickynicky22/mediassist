import type { ResultSetHeader } from "mysql2/promise";
import { connect, requireDatabaseUrl } from "./db-connection";

/**
 * Usage : npm run db:verify-email -- adresse@example.com
 *
 * À utiliser seulement quand l'envoi d'email n'est pas disponible et que
 * l'opérateur a vérifié l'adresse par un autre canal (contact direct,
 * réponse à un message…). La commande est idempotente.
 */
async function main(): Promise<void> {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) {
    console.error("Usage : npm run db:verify-email -- adresse@example.com");
    process.exit(1);
  }

  const connection = await connect(requireDatabaseUrl());
  try {
    const [result] = await connection.execute<ResultSetHeader>(
      `UPDATE users
          SET email_verified_at = COALESCE(email_verified_at, UTC_TIMESTAMP())
        WHERE email = ?`,
      [email],
    );

    if (result.affectedRows === 0) {
      console.error(`Aucun compte pour ${email}.`);
      process.exit(1);
    }

    console.log(`Adresse confirmée : ${email}`);
  } finally {
    await connection.end();
  }
}

void main();
