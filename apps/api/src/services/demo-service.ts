import { randomUUID } from "node:crypto";
import type { PoolConnection } from "mysql2/promise";
import { DOCUMENTS, DOCUMENT_TYPES } from "../config/documents";
import { signAccessToken } from "../lib/auth";
import { renderAnswer, type AssistantAnswer } from "../lib/chat-simulator";
import { isDuplicateKey, withTransaction } from "../lib/db";
import { serializeUser } from "../lib/serializers";
import type { DemoMode, PublicUser } from "../types";
import { createConversation, insertMessage, touchConversation } from "../repositories/chat";
import {
  createDemoSession,
  deleteDemoTemplate,
  deleteDemoUser,
  findDemoSessionById,
  findDemoTemplateByEmail,
  insertDemoConsent,
  insertDemoUser,
  purgeOldDemoUsers,
  revokeDemoSession,
} from "../repositories/demo";
import { findUserById } from "../repositories/users";

export const DEMO_SESSION_TTL_SECONDS = 30 * 60;
export const QUICK_DEMO_EMAIL = "demo.rapide@demo.invalid";
export const QUICK_DEMO_USERNAME = "Camille Démo";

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

/** Consentements déjà acceptés + conversations fictives, communs aux deux modes. */
async function seedDemoData(connection: PoolConnection, userId: string): Promise<void> {
  for (const type of DOCUMENT_TYPES) {
    await insertDemoConsent(connection, userId, type, DOCUMENTS[type].version);
  }

  for (const seed of DEMO_CONVERSATIONS) {
    await seedConversation(connection, userId, seed);
  }
}

async function createDemoUserSession(
  connection: PoolConnection,
  input: { username: string; email: string; mode: DemoMode },
): Promise<{ user: NonNullable<Awaited<ReturnType<typeof findUserById>>>; sessionId: string }> {
  const userId = await insertDemoUser(connection, {
    username: input.username,
    email: input.email,
    mode: input.mode,
  });
  await seedDemoData(connection, userId);

  const expiresAt = new Date(Date.now() + DEMO_SESSION_TTL_SECONDS * 1000);
  const sessionId = await createDemoSession(connection, userId, expiresAt, input.mode);
  const user = await findUserById(userId, connection);
  if (!user) {
    throw new Error("Le compte de démonstration n'a pas pu être créé.");
  }

  return { user, sessionId };
}

function buildDemoSession(
  user: NonNullable<Awaited<ReturnType<typeof findUserById>>>,
  sessionId: string,
  mode: DemoMode,
): DemoSession {
  const accessToken = signAccessToken({
    id: String(user.id),
    role: "patient",
    tokenVersion: Number(user.token_version ?? 0),
    demo: true,
    demoMode: mode,
    demoSessionId: sessionId,
    ttlSeconds: DEMO_SESSION_TTL_SECONDS,
  });

  return {
    access_token: accessToken,
    expires_in: DEMO_SESSION_TTL_SECONDS,
    user: serializeUser(user),
  };
}

/**
 * Mode démo libre : un compte jetable et une session isolée par visiteur,
 * avec deux conversations fictives et les consentements déjà acceptés.
 */
export async function startDemoSession(): Promise<DemoSession> {
  await purgeOldDemoUsers();

  const result = await withTransaction((connection) =>
    createDemoUserSession(connection, {
      username: "Invité démo",
      email: `demo+${randomUUID()}@demo.invalid`,
      mode: "free",
    }),
  );

  return buildDemoSession(result.user, result.sessionId, "free");
}

/**
 * (Re)crée le compte modèle de démonstration rapide. Ce compte dédié n'est
 * jamais connecté directement : chaque accès rapide en copie les données dans
 * un compte jetable isolé. Rejouable sans risque (idempotent).
 */
export async function resetQuickDemoTemplate(): Promise<string> {
  await deleteDemoTemplate(QUICK_DEMO_EMAIL);

  return withTransaction(async (connection) => {
    const userId = await insertDemoUser(connection, {
      username: QUICK_DEMO_USERNAME,
      email: QUICK_DEMO_EMAIL,
      mode: "quick",
      isTemplate: true,
    });
    await seedDemoData(connection, userId);
    return userId;
  });
}

async function ensureQuickDemoTemplate(): Promise<{ username: string }> {
  const existing = await findDemoTemplateByEmail(QUICK_DEMO_EMAIL);
  if (existing) return { username: existing.username };

  try {
    await resetQuickDemoTemplate();
  } catch (error) {
    // Deux premiers accès simultanés : le second réutilise le modèle créé par le premier.
    if (isDuplicateKey(error, "uq_users_email")) {
      const created = await findDemoTemplateByEmail(QUICK_DEMO_EMAIL);
      if (created) return { username: created.username };
    }
    throw error;
  }

  const created = await findDemoTemplateByEmail(QUICK_DEMO_EMAIL);
  if (!created) {
    throw new Error("Le compte modèle de démonstration n'a pas pu être créé.");
  }
  return { username: created.username };
}

/**
 * Mode accès rapide : authentifie le visiteur sur une copie isolée du compte
 * de démonstration préconfiguré, sans mot de passe ni donnée personnelle.
 */
export async function startQuickDemoSession(): Promise<DemoSession> {
  await purgeOldDemoUsers();
  const template = await ensureQuickDemoTemplate();

  const result = await withTransaction((connection) =>
    createDemoUserSession(connection, {
      username: template.username,
      email: `demo+quick+${randomUUID()}@demo.invalid`,
      mode: "quick",
    }),
  );

  return buildDemoSession(result.user, result.sessionId, "quick");
}

/** Révoque la session et supprime immédiatement le compte jetable et ses données. */
export async function endDemoSession(demoSessionId: string): Promise<void> {
  const session = await findDemoSessionById(demoSessionId);
  if (!session) return;

  await revokeDemoSession(demoSessionId);
  await deleteDemoUser(String(session.user_id));
}
