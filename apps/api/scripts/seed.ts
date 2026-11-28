import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import "dotenv/config";
import { DOCUMENTS, DOCUMENT_TYPES } from "../src/config/documents";
import { renderAnswer, simulatedAnswer } from "../src/lib/chat-simulator";
import { hashPassword } from "../src/lib/password";
import { connect, requireDatabaseUrl } from "./db-connection";

const DEMO_INVITATION = "MEDIASSIST-DEMO-2026";

interface DemoAccount {
  slot: number;
  username: string;
  email: string;
  role: "patient" | "admin";
}

const ACCOUNTS: DemoAccount[] = [
  { slot: 1, username: "Admin", email: "admin@mediassist.local", role: "admin" },
  { slot: 2, username: "Awa", email: "patient1@mediassist.local", role: "patient" },
  { slot: 3, username: "Koffi", email: "patient2@mediassist.local", role: "patient" },
];

function sha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

async function main(): Promise<void> {
  const password = process.env.SEED_PASSWORD ?? randomBytes(9).toString("base64url");
  if (password.length < 12) {
    console.error("SEED_PASSWORD doit contenir au moins 12 caractères.");
    process.exit(1);
  }

  const connection = await connect(requireDatabaseUrl());
  let created = 0;

  try {
    const passwordHash = await hashPassword(password);
    const userIds = new Map<string, string>();

    for (const account of ACCOUNTS) {
      const [existing] = await connection.query<RowDataPacket[]>(
        "SELECT id FROM users WHERE email = ? OR slot = ? LIMIT 1",
        [account.email, account.slot],
      );

      if (existing.length > 0) {
        const id = String(existing[0]?.id ?? "");
        if (id) userIds.set(account.email, id);
        console.log(`= ${account.email} déjà présent`);
        continue;
      }

      const [result] = await connection.execute<ResultSetHeader>(
        `INSERT INTO users (slot, username, email, password_hash, role, email_verified_at)
         VALUES (?, ?, ?, ?, ?, UTC_TIMESTAMP())`,
        [account.slot, account.username, account.email, passwordHash, account.role],
      );
      const userId = String(result.insertId);
      userIds.set(account.email, userId);
      created += 1;

      for (const type of DOCUMENT_TYPES) {
        await connection.execute(
          `INSERT INTO consents (user_id, document_type, document_version)
           VALUES (?, ?, ?)
           ON DUPLICATE KEY UPDATE accepted_at = accepted_at`,
          [userId, type, DOCUMENTS[type].version],
        );
      }
    }

    const [existingInvitation] = await connection.query<RowDataPacket[]>(
      "SELECT id FROM invitations WHERE code_hash = ? LIMIT 1",
      [sha256(DEMO_INVITATION)],
    );

    if (existingInvitation.length === 0) {
      await connection.execute(
        `INSERT INTO invitations (code_hash, expires_at)
         VALUES (?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 7 DAY))`,
        [sha256(DEMO_INVITATION)],
      );
    }

    const patientId = userIds.get("patient1@mediassist.local");
    if (patientId) {
      const [conversations] = await connection.query<RowDataPacket[]>(
        "SELECT id FROM conversations WHERE user_id = ? LIMIT 1",
        [patientId],
      );

      if (conversations.length === 0) {
        const [conversation] = await connection.execute<ResultSetHeader>(
          "INSERT INTO conversations (user_id, title) VALUES (?, ?)",
          [patientId, "Paludisme"],
        );
        const conversationId = String(conversation.insertId);
        const requestId = randomUUID();
        const question = "Quels sont les symptômes du paludisme ?";
        const answer = simulatedAnswer();

        await connection.execute(
          `INSERT INTO messages
             (conversation_id, request_id, client_message_id, role, content, status, urgency)
           VALUES (?, ?, ?, 'user', ?, 'ok', 'information')`,
          [conversationId, requestId, randomUUID(), question],
        );

        await connection.execute(
          `INSERT INTO messages
             (conversation_id, request_id, role, content, status, urgency, model,
              prompt_version, safety_flags, metadata)
           VALUES (?, ?, 'assistant', ?, 'ok', 'information', 'simulated',
                   'simulated-0.1.0', ?, ?)`,
          [
            conversationId,
            requestId,
            renderAnswer(answer),
            JSON.stringify(["question_generale"]),
            JSON.stringify(answer),
          ],
        );
      }
    }

    console.log("");
    console.log("Seed terminé.");
    if (created > 0) {
      console.log("Comptes de démonstration (mot de passe commun) :");
      for (const account of ACCOUNTS) {
        console.log(`  - ${account.email}  /  ${password}`);
      }
    } else {
      console.log("Comptes déjà présents : mot de passe inchangé.");
    }
    console.log(`Invitation à usage unique : ${DEMO_INVITATION}`);
    console.log("Ces identifiants sont réservés au développement local.");
  } finally {
    await connection.end();
  }
}

main().catch((error: unknown) => {
  console.error("Seed impossible :", error instanceof Error ? error.message : error);
  process.exit(1);
});
