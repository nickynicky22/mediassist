import "dotenv/config";
import type { RowDataPacket } from "mysql2/promise";
import { encryptText, isEncrypted } from "../src/lib/crypto";
import { connect, requireDatabaseUrl } from "./db-connection";

/**
 * Chiffre les contenus écrits avant l'activation de CONTENT_ENCRYPTION_KEY.
 * Idempotent : une valeur déjà chiffrée n'est jamais rechiffrée.
 * À exécuter après avoir renseigné la clé, avant de redémarrer l'API.
 */
interface TextRow extends RowDataPacket {
  id: string;
  value: string | null;
}

async function main(): Promise<void> {
  if (!process.env.CONTENT_ENCRYPTION_KEY) {
    console.error("CONTENT_ENCRYPTION_KEY est requise pour chiffrer les données existantes.");
    process.exit(1);
  }

  const connection = await connect(requireDatabaseUrl());
  let converted = 0;

  try {
    const [conversations] = await connection.query<TextRow[]>(
      "SELECT id, title AS value FROM conversations",
    );
    for (const row of conversations) {
      if (!row.value || isEncrypted(row.value)) continue;
      await connection.execute("UPDATE conversations SET title = ? WHERE id = ?", [
        encryptText(row.value),
        row.id,
      ]);
      converted += 1;
    }

    const [messages] = await connection.query<TextRow[]>(
      "SELECT id, content AS value FROM messages",
    );
    for (const row of messages) {
      if (!row.value || isEncrypted(row.value)) continue;
      await connection.execute("UPDATE messages SET content = ? WHERE id = ?", [
        encryptText(row.value),
        row.id,
      ]);
      converted += 1;
    }

    // Les métadonnées sont un JSON qui peut contenir du texte médical.
    const [metadata] = await connection.query<TextRow[]>(
      "SELECT id, metadata AS value FROM messages WHERE metadata IS NOT NULL",
    );
    for (const row of metadata) {
      if (!row.value) continue;
      let parsed: unknown;
      try {
        parsed = JSON.parse(row.value) as unknown;
      } catch {
        continue;
      }
      if (typeof parsed === "string") continue; // déjà chiffré
      await connection.execute("UPDATE messages SET metadata = ? WHERE id = ?", [
        JSON.stringify(encryptText(JSON.stringify(parsed))),
        row.id,
      ]);
      converted += 1;
    }

    const [feedback] = await connection.query<TextRow[]>(
      "SELECT id, comment AS value FROM feedback WHERE comment IS NOT NULL",
    );
    for (const row of feedback) {
      if (!row.value || isEncrypted(row.value)) continue;
      await connection.execute("UPDATE feedback SET comment = ? WHERE id = ?", [
        encryptText(row.value),
        row.id,
      ]);
      converted += 1;
    }

    console.log(`Chiffrement terminé : ${converted} valeur(s) convertie(s).`);
  } finally {
    await connection.end();
  }
}

main().catch((error: unknown) => {
  console.error("Chiffrement impossible :", error instanceof Error ? error.message : error);
  process.exit(1);
});
