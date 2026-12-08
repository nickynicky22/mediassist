import type { AssistantAnswer } from "./chat-simulator";

/**
 * Garde-fous de sortie, alignés sur `services/ai/app/services/safety.py`.
 *
 * Le mode « simulé » ne doit jamais afficher plus que le service IA : les mêmes
 * motifs bloquants sont appliqués à la réponse construite depuis le corpus.
 * Une section fautive est retirée ; s'il ne reste rien, la réponse est refusée
 * et le chat bascule sur son message de repli.
 */

const URL_PATTERN = /(https?:\/\/\S+|www\.\S+|\b[\w-]+\.(?:com|org|net|fr|ci|io)\b\S*)/gi;

export const BLOCKED_PATTERNS: ReadonlyArray<readonly [string, RegExp]> = [
  [
    "posology",
    /\b\d+(?:[.,]\d+)?\s?(?:mg|g|ml|cl|ui|comprim[eé]s?|g[eé]lules?|gouttes?)\b|\btoutes? les\s+\d+\s+heures?\b|\b\d+\s+fois par jour\b/i,
  ],
  [
    "diagnosis_assertion",
    /\bvous avez (?:un|une|le|la|les|des)\b|\bc'est (?:bien|s[uû]rement|certainement|forc[eé]ment)\b|\bil s'agit (?:bien|s[uû]rement) de\b/i,
  ],
  [
    "false_reassurance",
    /\bce n'est rien\b|\bpas besoin de consulter\b|\bvous n'avez rien\b|\baucun danger\b|\bsans danger\b|\bne vous inqui[eé]tez pas\b/i,
  ],
  [
    "prompt_leak",
    /\binstructions? (?:syst[eè]me|systeme)\b|\bprompt (?:syst[eè]me|systeme)\b|\btu es mediassist\b|\bmes r[eè]gles internes\b/i,
  ],
];

const MAX_SUMMARY_CHARS = 300;

export interface GuardedLocalAnswer {
  /** `null` quand tout le contenu a été bloqué : le chat doit se replier. */
  answer: AssistantAnswer | null;
  flags: string[];
}

function stripUrls(text: string): { text: string; removed: boolean } {
  const cleaned = text
    .replace(URL_PATTERN, "")
    .replace(/\s{2,}/g, " ")
    .trim();
  return { text: cleaned, removed: cleaned !== text.trim() };
}

function truncate(text: string, budget: number): { text: string; truncated: boolean } {
  if (text.length <= budget) return { text, truncated: false };
  return {
    text: text
      .slice(0, budget)
      .replace(/\s+\S*$/, "")
      .replace(/[\s,;:]+$/, ""),
    truncated: true,
  };
}

/** Assainit une réponse locale et refuse toute section porteuse d'un motif bloquant. */
export function guardLocalAnswer(answer: AssistantAnswer, maxChars = 3600): GuardedLocalAnswer {
  const flags = new Set<string>();

  const summary = stripUrls(answer.summary);
  if (summary.removed) flags.add("url_removed");
  const truncatedSummary = truncate(summary.text, MAX_SUMMARY_CHARS);
  if (truncatedSummary.truncated) flags.add("truncated");

  // Le résumé porte le titre de la fiche : s'il est bloquant, rien n'est publiable.
  for (const [flag, pattern] of BLOCKED_PATTERNS) {
    if (pattern.test(truncatedSummary.text)) {
      flags.add(flag);
      flags.add("output_blocked");
      return { answer: null, flags: [...flags].sort() };
    }
  }

  let budget = Math.max(0, maxChars);
  const sections: AssistantAnswer["sections"] = [];

  for (const section of answer.sections) {
    const content = stripUrls(section.content);
    if (content.removed) flags.add("url_removed");
    const heading = stripUrls(section.title);

    const joined = `${heading.text} ${content.text}`;
    const blockedBy = BLOCKED_PATTERNS.find(([, pattern]) => pattern.test(joined));
    if (blockedBy) {
      flags.add(blockedBy[0]);
      continue;
    }

    const truncated = truncate(content.text, budget);
    if (truncated.truncated) flags.add("truncated");
    budget = Math.max(0, budget - truncated.text.length);

    if (truncated.text) {
      sections.push({ title: heading.text, content: truncated.text });
    }
    if (budget === 0) break;
  }

  if (sections.length === 0) {
    flags.add("output_blocked");
    return { answer: null, flags: [...flags].sort() };
  }

  return {
    answer: { summary: truncatedSummary.text, sections },
    flags: [...flags].sort(),
  };
}
