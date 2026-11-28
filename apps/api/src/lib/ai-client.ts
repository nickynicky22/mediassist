import { z } from "zod";
import { env } from "../config/env";
import type { UrgencyLevel } from "../types";

const urgencySchema = z.enum(["none", "information", "consultation", "urgent", "emergency"]);

const aiResponseSchema = z.object({
  status: z.enum(["success", "insufficient_sources", "blocked", "provider_unavailable"]),
  answer: z.object({
    summary: z.string().min(1).max(300),
    sections: z
      .array(
        z.object({
          title: z.string().min(1).max(80),
          content: z.string().min(1).max(1500),
        }),
      )
      .min(1)
      .max(4),
    sources: z
      .array(
        z.object({
          source_id: z.number().int().positive(),
          citation_label: z.string().min(1).max(16),
        }),
      )
      .max(5),
  }),
  urgency: urgencySchema,
  safety: z.object({
    flags: z.array(z.string()),
    output_blocked: z.boolean(),
  }),
  usage: z.object({
    model: z.string(),
    tokens_in: z.number().int().nonnegative(),
    tokens_out: z.number().int().nonnegative(),
    latency_ms: z.number().int().nonnegative(),
  }),
  prompt_version: z.string(),
});

export type AiAnswer = z.infer<typeof aiResponseSchema>;

export interface AiRequestMessage {
  role: "user" | "assistant";
  content: string;
}

export interface AiRequestInput {
  requestId: string;
  userPseudoId: string;
  messages: AiRequestMessage[];
  urgency: UrgencyLevel;
  flags: string[];
}

export type AiOutcome =
  | { ok: true; data: AiAnswer }
  | { ok: false; reason: "http_error" | "invalid_response" | "unreachable" };

const AI_TIMEOUT_MS = 20_000;

/**
 * Vérifie la disponibilité du service Python.
 * Le service est interne : il n'est jamais exposé publiquement.
 */
export async function checkAiService(): Promise<"ok" | "degraded"> {
  try {
    const response = await fetch(`${env.AI_SERVICE_URL}/health`, {
      signal: AbortSignal.timeout(1200),
    });
    return response.ok ? "ok" : "degraded";
  } catch {
    return "degraded";
  }
}

/**
 * Appel interne best-effort : ne lève jamais, pour que le chat conserve un repli sûr.
 */
export async function requestAiAnswer(input: AiRequestInput): Promise<AiOutcome> {
  try {
    const response = await fetch(
      `${env.AI_SERVICE_URL.replace(/\/+$/, "")}/internal/v1/answer`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Internal-Token": env.INTERNAL_SERVICE_TOKEN,
        },
        body: JSON.stringify({
          request_id: input.requestId,
          user_pseudo_id: input.userPseudoId,
          locale: "fr",
          messages: input.messages,
          pre_safety: {
            flags: input.flags,
            urgency: input.urgency,
          },
        }),
        signal: AbortSignal.timeout(AI_TIMEOUT_MS),
      },
    );

    if (!response.ok) {
      return { ok: false, reason: "http_error" };
    }

    const parsed = aiResponseSchema.safeParse(await response.json());
    if (!parsed.success) {
      return { ok: false, reason: "invalid_response" };
    }

    return { ok: true, data: parsed.data };
  } catch {
    return { ok: false, reason: "unreachable" };
  }
}
