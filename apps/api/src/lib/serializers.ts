import type { DemoMode, PublicUser, UrgencyLevel, UserRole, UserStatus } from "../types";
import { decryptText, isEncrypted } from "./crypto";
import { toIso } from "./time";
import type { AnswerSection } from "./chat-simulator";

export interface UserLike {
  id: string | number;
  username: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  created_at: Date | string | null;
  email_verified_at?: Date | string | null;
  totp_enabled_at?: Date | string | null;
  is_demo?: number | boolean | null;
  demo_mode?: string | null;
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
  const demo = Boolean(user.is_demo);
  const demoMode: DemoMode | null = demo
    ? user.demo_mode === "quick"
      ? "quick"
      : "free"
    : null;

  return {
    id: String(user.id),
    username: user.username,
    email: user.email,
    role: user.role,
    status: user.status === "active" ? "active" : "suspended",
    created_at: toIso(user.created_at),
    email_verified_at: toIso(user.email_verified_at ?? null),
    mfa_enabled: Boolean(user.totp_enabled_at),
    demo,
    demo_mode: demoMode,
  };
}

/** Déballe un JSON de métadonnées, éventuellement chiffré (chaîne `enc:v1:`). */
export function readMetadata(raw: unknown): unknown {
  if (raw === null || raw === undefined || raw === "") return null;

  if (typeof raw === "object") return raw;
  if (typeof raw !== "string") return null;

  // MySQL rend une colonne JSON tantôt en chaîne, tantôt en JSON déjà parsé :
  // on couvre la valeur chiffrée directe, la valeur JSON entre guillemets, puis l'objet.
  const trimmed = raw.trim();
  if (isEncrypted(trimmed)) return JSON.parse(decryptText(trimmed));

  try {
    const value = JSON.parse(trimmed) as unknown;
    if (typeof value === "string") return JSON.parse(decryptText(value));
    return value;
  } catch {
    return null;
  }
}

export function parseAnswerMetadata(raw: unknown): {
  summary: string | null;
  sections: AnswerSection[];
} {
  if (!raw) return { summary: null, sections: [] };

  try {
    const value = readMetadata(raw);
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
    content: decryptText(message.content),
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
