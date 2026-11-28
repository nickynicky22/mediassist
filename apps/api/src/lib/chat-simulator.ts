import type { UrgencyLevel } from "../types";

export interface AnswerSection {
  title: string;
  content: string;
}

export interface AssistantAnswer {
  summary: string;
  sections: AnswerSection[];
}

/**
 * Réponse fixe du jalon M1 : aucun fournisseur IA n'est appelé.
 * Elle permet au mobile de travailler sur un contrat stable et sûr.
 */
export function simulatedAnswer(): AssistantAnswer {
  return {
    summary: "Information générale",
    sections: [
      {
        title: "Ce que je peux dire",
        content:
          "MediAssist ne peut pas poser de diagnostic à partir d'un message. Cette réponse présente des informations générales et ne remplace pas une consultation.",
      },
      {
        title: "Quand consulter",
        content:
          "Si les signes sont inhabituels, intenses, persistent ou s'aggravent, consultez un professionnel de santé.",
      },
      {
        title: "À retenir",
        content:
          "Cette réponse est informative. Elle ne constitue pas un diagnostic et ne permet pas de choisir un traitement.",
      },
    ],
  };
}

export function urgentAnswer(level: Extract<UrgencyLevel, "urgent" | "emergency">): AssistantAnswer {
  if (level === "emergency") {
    return {
      summary: "Signes potentiellement graves",
      sections: [
        {
          title: "Que faire",
          content:
            "Contactez immédiatement les secours de votre pays ou rendez-vous au service d'urgence le plus proche. Ne restez pas seul si vous le pouvez.",
        },
        {
          title: "Important",
          content:
            "MediAssist ne peut pas évaluer votre situation et ne peut pas confirmer un diagnostic. Ce message décrit un signe potentiel, pas un état médical.",
        },
      ],
    };
  }

  return {
    summary: "Signes nécessitant un avis rapide",
    sections: [
      {
        title: "Que faire",
        content:
          "Consultez rapidement un professionnel de santé. Si les signes s'aggravent, contactez les secours de votre pays.",
      },
      {
        title: "Important",
        content:
          "MediAssist ne peut pas évaluer votre situation et ne peut pas confirmer un diagnostic. Ce message décrit un signe potentiel, pas un état médical.",
      },
    ],
  };
}

export function renderAnswer(answer: AssistantAnswer): string {
  const parts = [answer.summary, ...answer.sections.map((section) => `${section.title}\n${section.content}`)];
  return parts.join("\n\n");
}
