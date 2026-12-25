import { MEDICAL_DISCLAIMER_TEXT, MEDICAL_DISCLAIMER_VERSION } from "../config/documents";
import { AppError } from "../errors";
import { getConfig } from "../lib/app-config";
import { audit } from "../lib/audit";
import { canSendMail } from "../lib/mailer";
import { decryptText } from "../lib/crypto";
import type { AiRequestMessage } from "../lib/ai-client";
import { renderAnswer, simulatedAnswer, urgentAnswer } from "../lib/chat-simulator";
import { answerFromCorpus } from "../lib/local-knowledge";
import { withNamedLock } from "../lib/locks";
import { decodeCursor, encodeCursor } from "../lib/pagination";
import {
  readMetadata,
  serializeMessage,
  serializeSources,
  type SerializedMessage,
} from "../lib/serializers";
import { secondsUntilUtcMidnight, toIso, truncate, utcToday } from "../lib/time";
import { detectUrgency } from "../lib/urgency";
import { withTransaction } from "../lib/db";
import type { FeedbackRating, UrgencyLevel } from "../types";
import {
  createConversation,
  deleteConversation as deleteConversationRow,
  findAssistantByRequestId,
  findConversation,
  findMessageInConversation,
  findUserMessageByClientId,
  getUsageCount,
  incrementUsage,
  insertEmergencyEvent,
  insertMessage,
  insertMessageSources,
  listConversations,
  listMessages,
  listSourcesForMessageIds,
  touchConversation,
  upsertFeedback,
  type MessageRow,
} from "../repositories/chat";
import { findApprovedSourcesByIds } from "../repositories/sources";
import { findUserById } from "../repositories/users";
import { buildAiPlan } from "./ai-answer";
import { hasCurrentConsent } from "./consent-service";

export interface ChatInput {
  conversation_id?: string | null;
  client_message_id: string;
  message: string;
}

export interface ChatResult {
  conversation_id: string;
  user_message: SerializedMessage;
  assistant_message: SerializedMessage;
  sources: ReturnType<typeof serializeSources>;
  urgency: UrgencyLevel;
  medical_disclaimer: { version: string; text: string };
  emergency_numbers: string[];
  ai_called: boolean;
  usage: { questions_remaining_today: number };
}

export interface ConversationView {
  id: string;
  title: string;
  messages: SerializedMessage[];
}

export interface HistoryView {
  items: Array<{ id: string; title: string; updated_at: string | null; message_count: number }>;
  next_cursor: string | null;
}

function conversationTitle(message: string): string {
  const compact = message.replace(/\s+/g, " ").trim();
  return truncate(compact, 60) || "Nouvelle conversation";
}

function wasAiCalled(raw: unknown): boolean {
  const value = readMetadata(raw);
  return (
    typeof value === "object" &&
    value !== null &&
    (value as { ai_called?: unknown }).ai_called === true
  );
}

async function recentHistory(conversationId: string | null): Promise<AiRequestMessage[]> {
  if (!conversationId) return [];

  const rows = (await listMessages(conversationId, 10, null)).reverse();
  return rows
    .filter((row) => row.role !== "system" && row.content.trim().length > 0)
    .map((row) => ({
      role: row.role === "assistant" ? "assistant" : "user",
      content: truncate(decryptText(row.content), 1500),
    }));
}

function flattenNumbers(value: unknown): string[] {
  if (typeof value === "string" || typeof value === "number") return [String(value)];
  if (Array.isArray(value)) return value.flatMap((item) => flattenNumbers(item));
  if (typeof value === "object" && value !== null) {
    return Object.values(value).flatMap((item) => flattenNumbers(item));
  }
  return [];
}

async function emergencyNumbers(): Promise<string[]> {
  const configured = await getConfig<unknown>("emergency_numbers", {});
  return [...new Set(flattenNumbers(configured))];
}

/** Ne conserve que les citations dont la source est approuvée en base (clé étrangère). */
async function approvedCitations(
  citations: Array<{ sourceId: string; label: string }>,
): Promise<Array<{ sourceId: string; label: string }>> {
  if (citations.length === 0) return [];
  const rows = await findApprovedSourcesByIds(citations.map((citation) => citation.sourceId));
  const approved = new Set(rows.map((row) => String(row.id)));
  return citations.filter((citation) => approved.has(citation.sourceId));
}

async function sourcesByMessage(
  messageIds: string[],
): Promise<Map<string, ReturnType<typeof serializeSources>>> {
  const rows = await listSourcesForMessageIds(messageIds);
  const map = new Map<string, ReturnType<typeof serializeSources>>();

  for (const row of rows) {
    const key = String(row.message_id);
    const current = map.get(key) ?? [];
    current.push({
      label: row.citation_label,
      title: row.title,
      publisher: row.publisher,
      url: row.url,
    });
    map.set(key, current);
  }

  return map;
}

async function buildResultFromRows(
  userId: string,
  conversationId: string,
  userMessage: MessageRow,
  assistantMessage: MessageRow,
): Promise<ChatResult> {
  const quota = await getConfig<number>("daily_question_quota", 20);
  const used = await getUsageCount(userId, utcToday());
  const sources = await sourcesByMessage([String(assistantMessage.id)]);
  const urgent = assistantMessage.urgency === "urgent" || assistantMessage.urgency === "emergency";

  return {
    conversation_id: conversationId,
    user_message: serializeMessage(userMessage),
    assistant_message: serializeMessage(
      assistantMessage,
      sources.get(String(assistantMessage.id)) ?? [],
    ),
    sources: sources.get(String(assistantMessage.id)) ?? [],
    urgency: assistantMessage.urgency,
    medical_disclaimer: {
      version: MEDICAL_DISCLAIMER_VERSION,
      text: MEDICAL_DISCLAIMER_TEXT,
    },
    emergency_numbers: urgent ? await emergencyNumbers() : [],
    ai_called: wasAiCalled(assistantMessage.metadata),
    usage: { questions_remaining_today: Math.max(0, quota - used) },
  };
}

export async function sendMessage(
  userId: string,
  input: ChatInput,
  requestId: string,
): Promise<ChatResult> {
  return withNamedLock(
    `mediassist:chat:${userId}`,
    new AppError(
      429,
      "RATE_LIMITED",
      "Une question est déjà en cours de traitement. Patientez avant de réessayer.",
      1,
    ),
    async () => {
      const conversationId = input.conversation_id ?? null;

      if (conversationId) {
        const conversation = await findConversation(conversationId, userId);
        if (!conversation) {
          throw new AppError(404, "NOT_FOUND", "Conversation introuvable.");
        }
      }

      const consented = await hasCurrentConsent(
        userId,
        "medical_disclaimer",
        MEDICAL_DISCLAIMER_VERSION,
      );
      if (!consented) {
        throw new AppError(
          403,
          "FORBIDDEN",
          "L'avertissement médical doit être accepté avant de poser une question.",
        );
      }

      let existingUserMessage: MessageRow | null = null;
      if (conversationId) {
        existingUserMessage = await findUserMessageByClientId(
          conversationId,
          input.client_message_id,
        );

        if (existingUserMessage?.request_id) {
          const previousAssistant = await findAssistantByRequestId(
            conversationId,
            existingUserMessage.request_id,
          );
          if (previousAssistant) {
            return buildResultFromRows(
              userId,
              conversationId,
              existingUserMessage,
              previousAssistant,
            );
          }
        }
      }

      // L'usage est libre par défaut, même sans adresse confirmée : un compte
      // créé doit pouvoir poser une question sans dépendre d'un email. Un
      // administrateur peut réactiver l'exigence explicitement via app_config.
      const requireVerified = await getConfig<boolean>("require_verified_email", false);
      // Sans transport email, exiger la confirmation reviendrait à bloquer tous
      // les comptes sans recours possible : le service reste utilisable avec le
      // mot de passe, le consentement et le quota.
      if (requireVerified && canSendMail()) {
        const account = await findUserById(userId);
        if (!account?.email_verified_at) {
          throw new AppError(
            403,
            "EMAIL_NOT_VERIFIED",
            "Confirmez votre adresse email pour poser une question. Un lien vous a été envoyé à l'inscription.",
          );
        }
      }

      const detection = detectUrgency(input.message);
      const isUrgent = detection.urgency === "urgent" || detection.urgency === "emergency";
      const quota = await getConfig<number>("daily_question_quota", 20);
      const today = utcToday();
      const usedBefore = await getUsageCount(userId, today);

      if (!isUrgent && usedBefore >= quota) {
        throw new AppError(
          429,
          "QUOTA_EXCEEDED",
          "Quota quotidien atteint. Réessayez après 00:00 UTC.",
          secondsUntilUtcMidnight(),
        );
      }

      if (!isUrgent) {
        const aiEnabled = await getConfig<boolean>("ai_enabled", true);
        if (!aiEnabled) {
          throw new AppError(
            503,
            "AI_UNAVAILABLE",
            "Le service d'information est momentanément indisponible. Réessayez plus tard.",
            30,
          );
        }
      }

      const startedAt = Date.now();
      const messageRequestId = existingUserMessage?.request_id ?? requestId;
      const aiRequested = !isUrgent && (await getConfig<string>("ai_mode", "simulated")) === "real";
      const plan = aiRequested
        ? await buildAiPlan({
            userId,
            requestId: messageRequestId,
            message: input.message,
            history: await recentHistory(conversationId),
            urgency: detection.urgency,
            flags: detection.flags,
          })
        : null;
      // Mode simulé : la réponse est construite sur le corpus approuvé dès qu'une
      // fiche correspond, au lieu d'un texte figé identique à chaque question.
      const localAnswer = !isUrgent && !aiRequested ? answerFromCorpus(input.message) : null;
      const answer = isUrgent
        ? urgentAnswer(detection.urgency as "urgent" | "emergency")
        : (plan?.answer ?? localAnswer?.answer ?? simulatedAnswer());
      const citations = plan?.citations ?? (await approvedCitations(localAnswer?.citations ?? []));
      const model =
        plan?.model ?? (aiRequested ? "fallback" : localAnswer ? "corpus-local" : "simulated");
      const promptVersion =
        plan?.promptVersion ??
        (aiRequested ? "fallback-0.0.0" : localAnswer ? "corpus-1.0.0" : "simulated-0.1.0");
      const assistantStatus = plan?.status === "blocked" ? "blocked" : "ok";
      const assistantMetadata = plan
        ? { ...plan.answer, ai_status: plan.aiStatus, ai_called: plan.aiCalled }
        : answer;

      const outcome = await withTransaction(async (connection) => {
        const targetConversationId =
          conversationId ??
          (await createConversation(connection, userId, conversationTitle(input.message)));

        const userMessageId = existingUserMessage
          ? String(existingUserMessage.id)
          : await insertMessage(connection, {
              conversationId: targetConversationId,
              requestId: messageRequestId,
              clientMessageId: input.client_message_id,
              role: "user",
              content: input.message,
              urgency: detection.urgency,
            });

        const assistantMessageId = await insertMessage(connection, {
          conversationId: targetConversationId,
          requestId: messageRequestId,
          clientMessageId: null,
          role: "assistant",
          content: renderAnswer(answer),
          status: assistantStatus,
          urgency: detection.urgency,
          model,
          promptVersion,
          tokensIn: plan?.tokensIn ?? null,
          tokensOut: plan?.tokensOut ?? null,
          latencyMs: plan?.latencyMs ?? Date.now() - startedAt,
          safetyFlags: [
            ...new Set([...detection.flags, ...(plan?.flags ?? []), ...(localAnswer?.flags ?? [])]),
          ],
          metadata: assistantMetadata,
        });

        if (citations.length > 0) {
          await insertMessageSources(connection, assistantMessageId, citations);
        }

        if (detection.urgency === "urgent" || detection.urgency === "emergency") {
          await insertEmergencyEvent(connection, {
            userId,
            conversationId: targetConversationId,
            messageId: assistantMessageId,
            level: detection.urgency,
            rulesTriggered: detection.flags,
          });
        } else {
          await incrementUsage(connection, userId, today);
        }

        await touchConversation(connection, targetConversationId);

        return {
          conversationId: targetConversationId,
          userMessageId,
          assistantMessageId,
        };
      });

      const [userMessage, assistantMessage] = await Promise.all([
        findMessageInConversation(outcome.userMessageId, outcome.conversationId),
        findMessageInConversation(outcome.assistantMessageId, outcome.conversationId),
      ]);

      if (!userMessage || !assistantMessage) {
        throw new AppError(500, "INTERNAL_ERROR", "La réponse n'a pas pu être relue.");
      }

      return buildResultFromRows(userId, outcome.conversationId, userMessage, assistantMessage);
    },
  );
}

export async function getConversation(
  userId: string,
  conversationId: string,
  limit: number,
  beforeCursor: string | undefined,
): Promise<ConversationView> {
  const conversation = await findConversation(conversationId, userId);
  if (!conversation) {
    throw new AppError(404, "NOT_FOUND", "Conversation introuvable.");
  }

  let beforeId: string | null = null;
  if (beforeCursor) {
    const decoded = decodeCursor(beforeCursor);
    if (!decoded?.id || !/^\d{1,20}$/.test(decoded.id)) {
      throw new AppError(422, "VALIDATION_ERROR", "Curseur invalide.");
    }
    beforeId = decoded.id;
  }

  const rows = (await listMessages(conversationId, limit, beforeId)).reverse();
  const assistantIds = rows.filter((row) => row.role === "assistant").map((row) => String(row.id));
  const sources = await sourcesByMessage(assistantIds);

  return {
    id: String(conversation.id),
    title: decryptText(conversation.title),
    messages: rows.map((row) => serializeMessage(row, sources.get(String(row.id)) ?? [])),
  };
}

export async function getHistory(
  userId: string,
  limit: number,
  cursor: string | undefined,
): Promise<HistoryView> {
  let decoded: { updated_at: string; id: string } | null = null;

  if (cursor) {
    const parsed = decodeCursor(cursor);
    const updatedAt = parsed?.updated_at ? new Date(parsed.updated_at) : null;
    if (
      !parsed?.updated_at ||
      !parsed.id ||
      !/^\d{1,20}$/.test(parsed.id) ||
      !updatedAt ||
      Number.isNaN(updatedAt.getTime())
    ) {
      throw new AppError(422, "VALIDATION_ERROR", "Curseur invalide.");
    }
    decoded = { updated_at: parsed.updated_at, id: parsed.id };
  }

  const rows = await listConversations(
    userId,
    limit,
    decoded
      ? {
          updatedAt: decoded.updated_at,
          id: decoded.id,
        }
      : null,
  );

  const hasMore = rows.length > limit;
  const page = rows.slice(0, limit);
  const last = page[page.length - 1];

  return {
    items: page.map((row) => ({
      id: String(row.id),
      title: decryptText(row.title),
      updated_at: toIso(row.updated_at),
      message_count: Number(row.message_count),
    })),
    next_cursor:
      hasMore && last
        ? encodeCursor({ updated_at: toIso(last.updated_at) ?? "", id: String(last.id) })
        : null,
  };
}

export async function removeConversation(userId: string, conversationId: string): Promise<void> {
  const conversation = await findConversation(conversationId, userId);
  if (!conversation) {
    throw new AppError(404, "NOT_FOUND", "Conversation introuvable.");
  }

  const deleted = await deleteConversationRow(conversationId, userId);
  if (!deleted) {
    throw new AppError(404, "NOT_FOUND", "Conversation introuvable.");
  }

  await audit({
    actorId: userId,
    action: "chat.conversation_deleted",
    resourceType: "conversation",
    resourceId: conversationId,
  });
}

export async function addFeedback(
  userId: string,
  conversationId: string,
  messageId: string,
  rating: FeedbackRating,
  comment: string | null,
): Promise<void> {
  const conversation = await findConversation(conversationId, userId);
  if (!conversation) {
    throw new AppError(404, "NOT_FOUND", "Conversation introuvable.");
  }

  const message = await findMessageInConversation(messageId, conversationId);
  if (!message || message.role !== "assistant") {
    throw new AppError(404, "NOT_FOUND", "Message introuvable dans cette conversation.");
  }

  await upsertFeedback(userId, messageId, rating, comment);
}
