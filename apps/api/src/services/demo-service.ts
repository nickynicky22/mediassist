import { randomUUID } from "node:crypto";
import type { PoolConnection } from "mysql2/promise";
import { DOCUMENTS, DOCUMENT_TYPES } from "../config/documents";
import { signAccessToken } from "../lib/auth";
import { renderAnswer, type AssistantAnswer } from "../lib/chat-simulator";
import { withTransaction } from "../lib/db";
import { serializeUser } from "../lib/serializers";
import type { PublicUser } from "../types";
import { createConversation, insertMessage, touchConversation } from "../repositories/chat";
import {
  createDemoSession,
  deleteDemoUser,
  findDemoSessionById,
  insertDemoConsent,
  insertDemoUser,
  purgeOldDemoUsers,
  revokeDemoSession,
} from "../repositories/demo";
import { findUserById } from "../repositories/users";

export const DEMO_SESSION_TTL_SECONDS = 30 * 60;

export interface DemoSession {
  access_token: string;
  expires_in: number;
  user: PublicUser;
}

interface DemoConversationSeed {
  title: string;
  question: string;
  answer: AssistantAnswer;
}

const DEMO_CONVERSATIONS: DemoConversationSeed[] = [
  {
    title: "Fièvre chez l'adulte : quand consulter ?",
    question:
      "En cas de fièvre, quels signes doivent faire demander un avis médical rapidement ? (exemple de conversation de démonstration)",
    answer: {
      summary: "Fièvre : des informations générales et des signes d'alerte",
      sections: [
        {
          title: "Ce que je peux dire",
          content:
            "La fièvre est un symptôme fréquent, le plus souvent lié à une infection. MediAssist ne peut pas en déterminer la cause ni poser de diagnostic.",
        },
        {
          title: "Quand demander un avis",
          content:
            "Un avis médical rapide est conseillé si la fièvre s'accompagne de signes inhabituels ou intenses, si elle persiste ou s'aggrave, ou en cas de fragilité particulière. En cas de signes graves, contactez les secours.",
        },
        {
          title: "À retenir",
          content:
            "Cette réponse est informative. Elle ne remplace pas une consultation et ne donne aucune posologie.",
        },
      ],
    },
  },
  {
    title: "Préparer une consultation médicale",
    question:
      "Comment préparer une consultation médicale pour bien exposer mes symptômes ? (exemple de conversation de démonstration)",
    answer: {
      summary: "Préparer sa consultation : quelques repères pratiques",
      sections: [
        {
          title: "Avant le rendez-vous",
          content:
            "Notez l'apparition et l'évolution des symptômes, les traitements en cours et leurs notices, ainsi que vos questions principales.",
        },
        {
          title: "Pendant la consultation",
          content:
            "Décrivez les faits sans les interpréter et posez vos questions. Le professionnel de santé décide des examens et du suivi adaptés à votre situation.",
        },
      ],
    },
  },
];

async function seedConversation(
  connection: PoolConnection,
  userId: string,
  seed: DemoConversationSeed,
): Promise<void> {
  const conversationId = await createConversation(connection, userId, seed.title);
  await insertMessage(connection, {
    conversationId,
    requestId: null,
    clientMessageId: null,
    role: "user",
    content: seed.question,
    urgency: "none",
  });
  await insertMessage(connection, {
    conversationId,
    requestId: null,
    clientMessageId: null,
    role: "assistant",
    content: renderAnswer(seed.answer),
    urgency: "none",
    model: "demo",
    promptVersion: "demo-1.0.0",
    metadata: seed.answer,
  });
  await touchConversation(connection, conversationId);
}

/**
 * Crée un compte jetable et une session démo isolée, avec deux conversations
 * fictives et les consentements requis déjà acceptés.
 */
export async function startDemoSession(): Promise<DemoSession> {
  await purgeOldDemoUsers();

  const result = await withTransaction(async (connection) => {
    const email = `demo+${randomUUID()}@demo.invalid`;
    const userId = await insertDemoUser(connection, { username: "Invité démo", email });

    for (const type of DOCUMENT_TYPES) {
      await insertDemoConsent(connection, userId, type, DOCUMENTS[type].version);
    }

    for (const seed of DEMO_CONVERSATIONS) {
      await seedConversation(connection, userId, seed);
    }

    const expiresAt = new Date(Date.now() + DEMO_SESSION_TTL_SECONDS * 1000);
    const sessionId = await createDemoSession(connection, userId, expiresAt);
    const user = await findUserById(userId, connection);
    if (!user) {
      throw new Error("Le compte de démonstration n'a pas pu être créé.");
    }

    return { user, sessionId };
  });

  const accessToken = signAccessToken({
    id: String(result.user.id),
    role: "patient",
    tokenVersion: Number(result.user.token_version ?? 0),
    demo: true,
    demoSessionId: result.sessionId,
    ttlSeconds: DEMO_SESSION_TTL_SECONDS,
  });

  return {
    access_token: accessToken,
    expires_in: DEMO_SESSION_TTL_SECONDS,
    user: serializeUser(result.user),
  };
}

/** Révoque la session et supprime immédiatement le compte jetable et ses données. */
export async function endDemoSession(demoSessionId: string): Promise<void> {
  const session = await findDemoSessionById(demoSessionId);
  if (!session) return;

  await revokeDemoSession(demoSessionId);
  await deleteDemoUser(String(session.user_id));
}
