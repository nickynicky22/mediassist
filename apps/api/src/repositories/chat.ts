import type { PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { encryptText } from "../lib/crypto";
import { execute, query } from "../lib/db";
import type { FeedbackRating, UrgencyLevel } from "../types";

export interface ConversationRow extends RowDataPacket {
  id: string;
  user_id: string;
  title: string;
  created_at: Date;
  updated_at: Date;
}

export interface ConversationListRow extends ConversationRow {
  message_count: number | string;
}

export interface MessageRow extends RowDataPacket {
  id: string;
  conversation_id: string;
  request_id: string | null;
  client_message_id: string | null;
  role: "user" | "assistant" | "system";
  content: string;
  status: "ok" | "error" | "blocked";
  urgency: UrgencyLevel;
  model: string | null;
  prompt_version: string | null;
  tokens_in: number | null;
  tokens_out: number | null;
  latency_ms: number | null;
  safety_flags: unknown;
  metadata: unknown;
  created_at: Date;
}

export interface MessageSourceRow extends RowDataPacket {
  message_id: string;
  citation_label: string;
  source_id: string;
  title: string;
  publisher: string;
  url: string;
}

export interface UsageRow extends RowDataPacket {
  request_count: number;
}

export interface FeedbackRow extends RowDataPacket {
  id: string;
  user_id: string;
  message_id: string;
  rating: FeedbackRating;
  comment: string | null;
  created_at: Date;
}

export interface ExportMessageRow extends RowDataPacket {
  conversation_id: string;
  conversation_title: string;
  conversation_created_at: Date;
  conversation_updated_at: Date;
  message_id: string | null;
  role: "user" | "assistant" | "system" | null;
  content: string | null;
  urgency: UrgencyLevel | null;
  metadata: unknown;
  message_created_at: Date | null;
}

export async function createConversation(
  connection: PoolConnection,
  userId: string,
  title: string,
): Promise<string> {
  const [result] = await connection.execute<ResultSetHeader>(
    "INSERT INTO conversations (user_id, title) VALUES (?, ?)",
    [userId, encryptText(title)],
  );
  return String(result.insertId);
}

export async function findConversation(
  conversationId: string,
  userId: string,
  connection?: PoolConnection,
): Promise<ConversationRow | null> {
  const sql = "SELECT * FROM conversations WHERE id = ? AND user_id = ? LIMIT 1";
  if (connection) {
    const [rows] = await connection.query<ConversationRow[]>(sql, [conversationId, userId]);
    return rows[0] ?? null;
  }
  const rows = await query<ConversationRow[]>(sql, [conversationId, userId]);
  return rows[0] ?? null;
}

export async function touchConversation(
  connection: PoolConnection,
  conversationId: string,
): Promise<void> {
  await connection.execute("UPDATE conversations SET updated_at = UTC_TIMESTAMP() WHERE id = ?", [
    conversationId,
  ]);
}

export async function deleteConversation(conversationId: string, userId: string): Promise<boolean> {
  const result = await execute("DELETE FROM conversations WHERE id = ? AND user_id = ?", [
    conversationId,
    userId,
  ]);
  return result.affectedRows > 0;
}

export async function listConversations(
  userId: string,
  limit: number,
  cursor: { updatedAt: string; id: string } | null,
): Promise<ConversationListRow[]> {
  const params: unknown[] = [userId];
  let where = "c.user_id = ?";

  if (cursor) {
    where += " AND (c.updated_at < ? OR (c.updated_at = ? AND c.id < ?))";
    params.push(new Date(cursor.updatedAt), new Date(cursor.updatedAt), cursor.id);
  }

  params.push(limit + 1);

  return query<ConversationListRow[]>(
    `SELECT c.id, c.user_id, c.title, c.created_at, c.updated_at,
            (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id) AS message_count
     FROM conversations c
     WHERE ${where}
     ORDER BY c.updated_at DESC, c.id DESC
     LIMIT ?`,
    params,
  );
}

export interface NewMessage {
  conversationId: string;
  requestId: string | null;
  clientMessageId: string | null;
  role: "user" | "assistant" | "system";
  content: string;
  status?: "ok" | "error" | "blocked";
  urgency?: UrgencyLevel;
  model?: string | null;
  promptVersion?: string | null;
  tokensIn?: number | null;
  tokensOut?: number | null;
  latencyMs?: number | null;
  safetyFlags?: unknown;
  metadata?: unknown;
}

export async function insertMessage(connection: PoolConnection, input: NewMessage): Promise<string> {
  const [result] = await connection.execute<ResultSetHeader>(
    `INSERT INTO messages
       (conversation_id, request_id, client_message_id, role, content, status, urgency,
        model, prompt_version, tokens_in, tokens_out, latency_ms, safety_flags, metadata)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      input.conversationId,
      input.requestId,
      input.clientMessageId,
      input.role,
      encryptText(input.content),
      input.status ?? "ok",
      input.urgency ?? "none",
      input.model ?? null,
      input.promptVersion ?? null,
      input.tokensIn ?? null,
      input.tokensOut ?? null,
      input.latencyMs ?? null,
      input.safetyFlags ? JSON.stringify(input.safetyFlags) : null,
      input.metadata ? JSON.stringify(encryptText(JSON.stringify(input.metadata))) : null,
    ],
  );
  return String(result.insertId);
}

export async function findUserMessageByClientId(
  conversationId: string,
  clientMessageId: string,
): Promise<MessageRow | null> {
  const rows = await query<MessageRow[]>(
    `SELECT * FROM messages
     WHERE conversation_id = ? AND client_message_id = ? AND role = 'user'
     LIMIT 1`,
    [conversationId, clientMessageId],
  );
  return rows[0] ?? null;
}

export async function findAssistantByRequestId(
  conversationId: string,
  requestId: string,
): Promise<MessageRow | null> {
  const rows = await query<MessageRow[]>(
    `SELECT * FROM messages
     WHERE conversation_id = ? AND request_id = ? AND role = 'assistant'
     ORDER BY id ASC LIMIT 1`,
    [conversationId, requestId],
  );
  return rows[0] ?? null;
}

export async function listMessages(
  conversationId: string,
  limit: number,
  beforeId: string | null,
): Promise<MessageRow[]> {
  const params: unknown[] = [conversationId];
  let where = "conversation_id = ?";

  if (beforeId) {
    where += " AND id < ?";
    params.push(beforeId);
  }
  params.push(limit);

  return query<MessageRow[]>(
    `SELECT * FROM messages WHERE ${where} ORDER BY id DESC LIMIT ?`,
    params,
  );
}

export async function findMessageInConversation(
  messageId: string,
  conversationId: string,
): Promise<MessageRow | null> {
  const rows = await query<MessageRow[]>(
    "SELECT * FROM messages WHERE id = ? AND conversation_id = ? LIMIT 1",
    [messageId, conversationId],
  );
  return rows[0] ?? null;
}

export async function listSourcesForMessageIds(messageIds: string[]): Promise<MessageSourceRow[]> {
  if (messageIds.length === 0) return [];
  const placeholders = messageIds.map(() => "?").join(", ");

  return query<MessageSourceRow[]>(
    `SELECT ms.message_id, ms.citation_label, s.id AS source_id, s.title, s.publisher, s.url
     FROM message_sources ms
     JOIN sources s ON s.id = ms.source_id
     WHERE ms.message_id IN (${placeholders})
     ORDER BY ms.message_id ASC, ms.citation_label ASC`,
    messageIds,
  );
}

export async function insertMessageSources(
  connection: PoolConnection,
  messageId: string,
  sources: Array<{ sourceId: string; label: string }>,
): Promise<void> {
  for (const source of sources) {
    await connection.execute(
      "INSERT INTO message_sources (message_id, source_id, citation_label) VALUES (?, ?, ?)",
      [messageId, source.sourceId, source.label],
    );
  }
}

export async function getUsageCount(userId: string, periodDate: string): Promise<number> {
  const rows = await query<UsageRow[]>(
    "SELECT request_count FROM usage_limits WHERE user_id = ? AND period_date = ? LIMIT 1",
    [userId, periodDate],
  );
  return Number(rows[0]?.request_count ?? 0);
}

export async function incrementUsage(
  connection: PoolConnection,
  userId: string,
  periodDate: string,
): Promise<void> {
  await connection.execute(
    `INSERT INTO usage_limits (user_id, period_date, request_count)
     VALUES (?, ?, 1)
     ON DUPLICATE KEY UPDATE request_count = request_count + 1`,
    [userId, periodDate],
  );
}

export async function insertEmergencyEvent(
  connection: PoolConnection,
  input: {
    userId: string;
    conversationId: string;
    messageId: string;
    level: "urgent" | "emergency";
    rulesTriggered: string[];
  },
): Promise<void> {
  await connection.execute(
    `INSERT INTO emergency_events (user_id, conversation_id, message_id, level, rules_triggered)
     VALUES (?, ?, ?, ?, ?)`,
    [input.userId, input.conversationId, input.messageId, input.level, JSON.stringify(input.rulesTriggered)],
  );
}

export async function upsertFeedback(
  userId: string,
  messageId: string,
  rating: FeedbackRating,
  comment: string | null,
): Promise<void> {
  await execute(
    `INSERT INTO feedback (user_id, message_id, rating, comment)
     VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE rating = VALUES(rating), comment = VALUES(comment)`,
    [userId, messageId, rating, comment === null ? null : encryptText(comment)],
  );
}

export async function listFeedbackForUser(userId: string): Promise<FeedbackRow[]> {
  return query<FeedbackRow[]>(
    "SELECT * FROM feedback WHERE user_id = ? ORDER BY created_at ASC",
    [userId],
  );
}

export async function listConversationsForExport(userId: string): Promise<ExportMessageRow[]> {
  return query<ExportMessageRow[]>(
    `SELECT c.id AS conversation_id, c.title AS conversation_title,
            c.created_at AS conversation_created_at, c.updated_at AS conversation_updated_at,
            m.id AS message_id, m.role, m.content, m.urgency, m.metadata,
            m.created_at AS message_created_at
     FROM conversations c
     LEFT JOIN messages m ON m.conversation_id = c.id
     WHERE c.user_id = ?
     ORDER BY c.updated_at DESC, m.id ASC`,
    [userId],
  );
}
