import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

import type { AssistantAnswer } from "./chat-simulator";
import { guardLocalAnswer } from "./safety-guard";

/**
 * Réponses du mode « simulé » construites sur le corpus de fiches approuvées.
 *
 * Objectif : ne plus renvoyer un texte figé identique à chaque question quand
 * aucun fournisseur IA n'est configuré. La sélection reste déterministe et
 * s'appuie uniquement sur des fiches `approved` (sources officielles relues),
 * sans jamais inventer de contenu ni de source.
 */

interface CorpusSection {
  heading: string;
  text: string;
}

interface CorpusFiche {
  source_id: number | string;
  title: string;
  publisher: string;
  url: string;
  category: string;
  validation_status: string;
  sections: CorpusSection[];
}

export interface CorpusAnswer {
  answer: AssistantAnswer;
  citations: Array<{ sourceId: string; label: string }>;
  flags: string[];
}

const STOPWORDS = new Set([
  "les",
  "des",
  "une",
  "aux",
  "que",
  "qui",
  "quoi",
  "quel",
  "quels",
  "quelle",
  "quelles",
  "est",
  "sont",
  "etre",
  "ete",
  "ont",
  "avec",
  "sans",
  "pour",
  "par",
  "sur",
  "dans",
  "chez",
  "comment",
  "pourquoi",
  "quand",
  "combien",
  "plus",
  "moins",
  "tres",
  "peut",
  "peuvent",
  "faire",
  "fait",
  "mon",
  "mes",
  "ton",
  "tes",
  "son",
  "ses",
  "notre",
  "nos",
  "votre",
  "vos",
  "leur",
  "leurs",
  "elle",
  "nous",
  "vous",
  "ils",
  "elles",
  "cette",
  "ces",
  "cet",
  "aussi",
  "mais",
  "donc",
  "car",
  "alors",
  "comme",
  "tout",
  "tous",
  "toute",
  "toutes",
  "bien",
  "savoir",
  "dire",
  "explique",
  "expliquer",
  "definition",
  "sujet",
  "question",
  "sante",
]);

function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function tokenize(value: string): string[] {
  return normalize(value)
    .split(" ")
    .filter((token) => token.length >= 3 && !STOPWORDS.has(token));
}

/**
 * Équivalence tolérante aux variantes (« prévention » / « prévenir »,
 * « symptômes » / « symptôme ») : les cinq premières lettres suffisent.
 */
function sameWord(left: string, right: string): boolean {
  if (left === right) return true;
  if (left.length < 5 || right.length < 5) return false;
  return left.slice(0, 5) === right.slice(0, 5);
}

function countMatches(tokens: string[], text: string): number {
  const words = normalize(text).split(" ").filter(Boolean);
  return tokens.filter((token) => words.some((word) => sameWord(token, word))).length;
}

function ficheScore(fiche: CorpusFiche, tokens: string[]): number {
  const title = countMatches(tokens, fiche.title) * 4;
  const category = countMatches(tokens, fiche.category) * 3;
  // Corps et intertitres ne pèsent que faiblement et sont plafonnés : une fiche
  // bavarde ne doit pas devancer la fiche d'introduction sur une question
  // générale (« le paludisme »). Seuls le titre et la catégorie discriminent.
  const body = Math.min(
    fiche.sections.reduce(
      (score, section) =>
        score + countMatches(tokens, section.heading) + countMatches(tokens, section.text),
      0,
    ),
    2,
  );
  return title + category + body * 0.5;
}

function corpusCandidates(): string[] {
  const fromEnv = process.env.CORPUS_DIR;
  const candidates = [
    fromEnv,
    resolve(process.cwd(), "services/ai/app/knowledge/corpus"),
    resolve(process.cwd(), "../../services/ai/app/knowledge/corpus"),
    // __dirname = apps/api/src/lib (tsx) ou apps/api/dist/lib (build) : quatre
    // remontées mènent à la racine du dépôt dans les deux cas.
    resolve(__dirname, "../../../../services/ai/app/knowledge/corpus"),
  ];
  return candidates.filter((candidate): candidate is string => Boolean(candidate));
}

let cache: CorpusFiche[] | null = null;

function isFiche(value: unknown): value is CorpusFiche {
  if (typeof value !== "object" || value === null) return false;
  const fiche = value as Record<string, unknown>;
  return (
    (typeof fiche.source_id === "number" || typeof fiche.source_id === "string") &&
    typeof fiche.title === "string" &&
    typeof fiche.category === "string" &&
    Array.isArray(fiche.sections)
  );
}

/** Charge les fiches approuvées une seule fois ; toute erreur de lecture est silencieuse. */
export function loadCorpus(): CorpusFiche[] {
  if (cache) return cache;

  for (const directory of corpusCandidates()) {
    if (!existsSync(directory)) continue;
    try {
      const fiches = readdirSync(directory)
        .filter((name) => name.endsWith(".json"))
        .map((name) => JSON.parse(readFileSync(join(directory, name), "utf8")) as unknown)
        .filter(isFiche)
        .filter((fiche) => fiche.validation_status === "approved");
      if (fiches.length > 0) {
        cache = fiches;
        return cache;
      }
    } catch {
      // Dossier illisible : on essaie l'emplacement suivant, sans interrompre le chat.
    }
  }

  cache = [];
  return cache;
}

/** Libellés des sujets couverts, dérivés des titres de fiches. */
export function corpusTopics(): string[] {
  const topics = new Set<string>();
  for (const fiche of loadCorpus()) {
    const label = fiche.title.split(":")[0]?.trim() || fiche.category;
    topics.add(label);
  }
  return [...topics];
}

/**
 * Répond à une question à partir de la fiche approuvée la plus proche.
 * Renvoie `null` quand aucune fiche ne correspond : le service garde alors son
 * message de repli, plutôt que d'afficher un contenu hors corpus.
 */
export function answerFromCorpus(question: string): CorpusAnswer | null {
  const tokens = tokenize(question);
  if (tokens.length === 0) return null;

  let best: CorpusFiche | null = null;
  let bestScore = 0;

  const fiches = loadCorpus()
    .map((fiche) => ({ fiche, score: ficheScore(fiche, tokens) }))
    // À score égal, la fiche d'introduction (plus petit identifiant) gagne.
    .sort(
      (left, right) =>
        right.score - left.score || Number(left.fiche.source_id) - Number(right.fiche.source_id),
    );

  for (const entry of fiches) {
    if (entry.score > bestScore) {
      best = entry.fiche;
      bestScore = entry.score;
      break;
    }
  }

  // Un seul mot du titre ne doit pas suffire : on exige une vraie couverture.
  if (!best || bestScore < 4) return null;

  const ranked = best.sections
    .map((section, index) => ({
      section,
      index,
      matches: countMatches(tokens, section.heading) * 2 + countMatches(tokens, section.text),
    }))
    .sort((left, right) => right.matches - left.matches || left.index - right.index);

  const retained = ranked.filter((entry) => entry.matches > 0).slice(0, 3);
  const sections = retained.length > 0 ? retained : ranked.slice(0, 2);

  // Mêmes garde-fous que la sortie du modèle : aucune posologie ne doit
  // atteindre l'utilisateur, même si une fiche approuvée en contient une.
  const guarded = guardLocalAnswer({
    summary: best.title,
    sections: sections.map((entry) => ({
      title: entry.section.heading,
      content: entry.section.text,
    })),
  });

  if (!guarded.answer) return null;

  return {
    answer: guarded.answer,
    citations: [{ sourceId: String(best.source_id), label: "S1" }],
    flags: guarded.flags,
  };
}
