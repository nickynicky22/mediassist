import type { PublicUser, UrgencyLevel, UserRole, UserStatus } from "../types";
import { toIso } from "./time";
import type { AnswerSection } from "./chat-simulator";

export interface UserLike {
  id: string | number;
  username: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  created_at: Date | string | null;
}

export interface MessageLike {
  id: string | number;
  role: "user" | "assistant" | "system";
  content: string;
  urgency: UrgencyLevel;
  metadata: unknown;
  created_at: Date | string | null;
}

export interface SourceLike {
  source_id: string | number;
  citation_label: string;
  title: string;
  publisher: string;
  url: string;
}

export interface SerializedSource {
  label: string;
  title: string;
  publisher: string;
  url: string;
}

export interface SerializedMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  summary: string | null;
  sections: AnswerSection[];
  urgency: UrgencyLevel;
  created_at: string | null;
  sources?: SerializedSource[];
}

export function serializeUser(user: UserLike): PublicUser {
  return {
    id: String(user.id),
    username: user.username,
    email: user.email,
    role: user.role,
    status: user.status === "active" ? "active" : "suspended",
    created_at: toIso(user.created_at),
  };
}

export function parseAnswerMetadata(raw: unknown): {
  summary: string | null;
  sections: AnswerSection[];
} {
  if (!raw) return { summary: null, sections: [] };

  try {
    const value = typeof raw === "string" ? (JSON.parse(raw) as unknown) : raw;
    if (typeof value !== "object" || value === null) return { summary: null, sections: [] };

    const record = value as { summary?: unknown; sections?: unknown };
    const summary = typeof record.summary === "string" ? record.summary : null;
    const sections = Array.isArray(record.sections)
      ? record.sections
          .filter(
            (section): section is { title: string; content: string } =>
              typeof section === "object" &&
              section !== null &&
              typeof (section as { title?: unknown }).title === "string" &&
              typeof (section as { content?: unknown }).content === "string",
          )
          .map((section) => ({ title: section.title, content: section.content }))
      : [];

    return { summary, sections };
  } catch {
    return { summary: null, sections: [] };
  }
}

export function serializeMessage(
  message: MessageLike,
  sources: SerializedSource[] = [],
): SerializedMessage {
  const parsed = message.role === "assistant" ? parseAnswerMetadata(message.metadata) : null;

  return {
    id: String(message.id),
    role: message.role,
    content: message.content,
    summary: parsed?.summary ?? null,
    sections: parsed?.sections ?? [],
    urgency: message.urgency,
    created_at: toIso(message.created_at),
    ...(message.role === "assistant" ? { sources } : {}),
  };
}

export function serializeSources(sources: SourceLike[]): SerializedSource[] {
  return sources.map((source) => ({
    label: source.citation_label,
    title: source.title,
    publisher: source.publisher,
    url: source.url,
  }));
}
