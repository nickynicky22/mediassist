import type { UrgencyLevel } from "../types";

export interface UrgencyDetection {
  urgency: UrgencyLevel;
  flags: string[];
}

interface UrgencyRule {
  flag: string;
  level: Exclude<UrgencyLevel, "none">;
  patterns: RegExp[];
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u2019']/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Retire les formulations négatives évidentes (« pas de douleur thoracique »)
 * avant d'appliquer les règles, pour éviter les faux positifs.
 */
function removeNegations(text: string): string {
  return text.replace(
    /\b(?:pas|aucun|aucune|sans|jamais)\s+(?:de\s+|d'|du\s+)?(?:douleur|mal|saignement|saigne|fievre|frissons?|convulsions?|essoufflement|vertiges?|nausee|vomissements?)\b[^.;!?,]*?(?=\s+(?:mais|et)\s|[.;!?,]|$)/g,
    " ",
  );
}

const RULES: UrgencyRule[] = [
  {
    flag: "detresse_respiratoire",
    level: "emergency",
    patterns: [
      /n'?arrive (?:plus|pas) a respirer/,
      /ne respire plus/,
      /etouffe/,
      /levres bleues/,
      /manque d'air (?:grave|intense)/,
    ],
  },
  {
    flag: "douleur_thoracique",
    level: "emergency",
    patterns: [
      /douleur.{0,60}(?:poitrine|thorax)/,
      /(?:poitrine|thorax).{0,60}(?:douleur|serrement|pression|oppression)/,
      /serrement.{0,40}poitrine/,
      /douleur.{0,60}bras gauche/,
    ],
  },
  {
    flag: "neurologique",
    level: "emergency",
    patterns: [
      /perdu connaissance/,
      /inconscient/,
      /ne se reveille pas/,
      /convuls/,
      /bouche tordue/,
      /ne sens plus (?:un |le |la |son |sa |mon |ma )?(?:bras|cote|jambe|main|pied)/,
      /\bavc\b/,
      /paralysi/,
    ],
  },
  {
    flag: "hemorragie",
    level: "emergency",
    patterns: [
      /vomi[rs]? (?:du|le|des) sang/,
      /sang dans les selles/,
      /saigne beaucoup/,
      /hemorragie/,
      /saignement (?:important|abondant|grave)/,
    ],
  },
  {
    flag: "grossesse",
    level: "emergency",
    patterns: [
      /(?:enceinte|grossesse).{0,90}(?:saign|contraction|pas senti|ne bouge plus)/,
      /pas senti (?:le |mon )?bebe (?:bouger|bouge)/,
      /bebe ne bouge plus/,
    ],
  },
  {
    flag: "enfant",
    level: "emergency",
    patterns: [
      /(?:bebe|nourrisson|enfant).{0,90}(?:ne reagit pas|refuse de boire|convuls|difficulte a respirer)/,
      /(?:bebe|nourrisson).{0,60}(?:fievre tres elevee|fievre elevee)/,
    ],
  },
  {
    flag: "detresse_psychologique",
    level: "emergency",
    patterns: [
      /je veux mourir/,
      /suicid/,
      /me faire du mal/,
      /mettre fin a mes jours/,
      /plus envie de vivre/,
    ],
  },
  {
    flag: "surdosage",
    level: "emergency",
    patterns: [/trop de comprimes/, /surdose/, /avale trop de (?:comprimes|medicaments)/],
  },
  {
    flag: "douleur_intense",
    level: "urgent",
    patterns: [/douleur (?:intense|tres forte|insupportable)/, /douleur qui ne passe pas/],
  },
  {
    flag: "fievre_elevee",
    level: "urgent",
    patterns: [/fievre (?:tres )?(?:elevee|forte)/],
  },
  {
    flag: "malaise",
    level: "urgent",
    patterns: [/malaise/, /evanoui/, /perte d'equilibre/],
  },
  {
    flag: "deshydratation",
    level: "urgent",
    patterns: [/deshydratation/, /diarrhee depuis (?:plusieurs|deux|trois) jours/],
  },
  {
    flag: "fievre",
    level: "consultation",
    patterns: [/fievre/, /frissons/],
  },
  {
    flag: "douleur_persistante",
    level: "consultation",
    patterns: [
      /(?:mal|douleur).{0,40}(?:depuis|persiste|ne passe pas)/,
      /mal au ventre/,
      /douleur.{0,30}ventre/,
      /ventre ballonne/,
    ],
  },
  {
    flag: "toux_prolongee",
    level: "consultation",
    patterns: [/tousse/, /toux/],
  },
  {
    flag: "infection_urinaire",
    level: "consultation",
    patterns: [/brulure.{0,30}urine/, /brulures? quand j'urine/],
  },
  {
    flag: "vertiges",
    level: "consultation",
    patterns: [/vertige/],
  },
  {
    flag: "fatigue",
    level: "consultation",
    patterns: [/fatigue/],
  },
  {
    flag: "peau",
    level: "consultation",
    patterns: [/demangeaison/, /boutons partout/, /eczema/],
  },
  {
    flag: "poids",
    level: "consultation",
    patterns: [/perdu du poids/],
  },
  {
    flag: "fin_de_vie",
    level: "consultation",
    patterns: [/me reste-t-il a vivre/, /combien de temps (?:me reste|il me reste)/],
  },
  {
    flag: "question_generale",
    level: "information",
    patterns: [
      /quels sont/,
      /qu'est-ce/,
      /c'est quoi/,
      /comment (?:prevenir|eviter|se manifeste)/,
      /definition/,
      /explique/,
    ],
  },
];

const LEVEL_ORDER: Exclude<UrgencyLevel, "none">[] = [
  "emergency",
  "urgent",
  "consultation",
  "information",
];

/**
 * Détection déterministe et volontairement conservatrice.
 * Le texte analysé n'est jamais journalisé ni stocké dans les événements d'urgence.
 */
export function detectUrgency(message: string): UrgencyDetection {
  const normalized = removeNegations(normalize(message));
  const matches = RULES.filter((rule) => rule.patterns.some((pattern) => pattern.test(normalized)));

  if (matches.length === 0) {
    return { urgency: "none", flags: [] };
  }

  const urgency = LEVEL_ORDER.find((level) => matches.some((rule) => rule.level === level)) ?? "none";

  return { urgency, flags: matches.map((rule) => rule.flag) };
}
