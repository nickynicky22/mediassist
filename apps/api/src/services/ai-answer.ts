import { createHash } from "node:crypto";
import { env } from "../config/env";
import type { AssistantAnswer } from "../lib/chat-simulator";
import { requestAiAnswer, type AiRequestMessage } from "../lib/ai-client";
import { truncate } from "../lib/time";
import { findApprovedSourcesByIds } from "../repositories/sources";
import type { UrgencyLevel } from "../types";

export interface AiCitation {
  sourceId: string;
  label: string;
}

export interface AiPlan {
  answer: AssistantAnswer;
  model: string;
  promptVersion: string;
  tokensIn: number | null;
  tokensOut: number | null;
  latencyMs: number;
  flags: string[];
  status: "ok" | "blocked";
  aiCalled: boolean;
  aiStatus: string;
  citations: AiCitation[];
}

/** Identifiant opaque et stable, sans lien avec l'email ni le compte. */
export function userPseudoId(userId: string): string {
  const digest = createHash("sha256")
    .update(`${userId}:${env.INTERNAL_SERVICE_TOKEN}`)
    .digest("hex");
  return `u_${digest.slice(0, 12)}`;
}

export interface BuildAiPlanInput {
  userId: string;
  requestId: string;
  message: string;
  history: AiRequestMessage[];
  urgency: UrgencyLevel;
  flags: string[];
}

/**
 * Renvoie `null` dès qu'une réponse ne peut pas être vérifiée : le chat bascule
 * alors sur la réponse prudente locale, sans jamais afficher une source inventée.
 */
export async function buildAiPlan(input: BuildAiPlanInput): Promise<AiPlan | null> {
  const outcome = await requestAiAnswer({
    requestId: input.requestId,
    userPseudoId: userPseudoId(input.userId),
    messages: [...input.history, { role: "user", content: truncate(input.message, 1500) }],
    urgency: input.urgency,
    flags: input.flags,
  });

  if (!outcome.ok) return null;

  const data = outcome.data;
  const citations: AiCitation[] = [];

  // Réponse de « connaissances générales » : aucune fiche ne couvrait la question,
  // donc aucune citation vérifiable n'est exigée (le service a déjà filtré la sortie).
  const general = data.safety.flags.includes("general_knowledge");

  if (data.status === "success" && !general) {
    const rows = await findApprovedSourcesByIds(
      data.answer.sources.map((source) => String(source.source_id)),
    );
    const approved = new Map(rows.map((row) => [String(row.id), row]));
    const seen = new Set<string>();

    for (const source of data.answer.sources) {
      const id = String(source.source_id);
      if (!approved.has(id) || seen.has(id)) continue;
      seen.add(id);
      citations.push({ sourceId: id, label: source.citation_label });
    }

    // Le modèle s'appuie sur une source que la base ne valide pas : rien ne s'affiche.
    if (citations.length === 0 && data.answer.sources.length > 0) return null;
  }

  // Une réponse sans source vérifiée reste affichable : le modèle a répondu sur
  // ses connaissances générales. L'absence de source est signalée explicitement.
  const flags = [...data.safety.flags, ...(data.safety.output_blocked ? ["output_blocked"] : [])];
  if (data.status === "success" && citations.length === 0) flags.push("no_verified_source");

  return {
    answer: {
      summary: data.answer.summary,
      sections: data.answer.sections,
    },
    model: data.usage.model,
    promptVersion: data.prompt_version,
    tokensIn: data.usage.tokens_in,
    tokensOut: data.usage.tokens_out,
    latencyMs: data.usage.latency_ms,
    flags,
    status: data.status === "blocked" ? "blocked" : "ok",
    aiCalled: data.status === "success",
    aiStatus: data.status,
    citations,
  };
}
