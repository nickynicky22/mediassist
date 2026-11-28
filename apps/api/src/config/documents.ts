import type { DocumentType } from "../types";

export interface DocumentDefinition {
  type: DocumentType;
  title: string;
  version: string;
  text: string;
}

export const MEDICAL_DISCLAIMER_VERSION = "2026-11-01";

export const MEDICAL_DISCLAIMER_TEXT =
  "Cette réponse est informative et ne constitue pas un diagnostic. Consultez un professionnel de santé.";

export const DOCUMENTS: Record<DocumentType, DocumentDefinition> = {
  medical_disclaimer: {
    type: "medical_disclaimer",
    title: "Avertissement médical",
    version: MEDICAL_DISCLAIMER_VERSION,
    text:
      "MediAssist informe et oriente. Il ne remplace pas un professionnel de santé, ne pose pas de diagnostic et ne prescrit aucun médicament.",
  },
  privacy_policy: {
    type: "privacy_policy",
    title: "Politique de confidentialité",
    version: "2026-11-01",
    text:
      "MediAssist conserve vos conversations pour vous permettre de les retrouver. Elles ne sont jamais utilisées pour entraîner un modèle. Vous pouvez les supprimer ou exporter vos données à tout moment.",
  },
  terms: {
    type: "terms",
    title: "Conditions d'utilisation",
    version: "2026-11-01",
    text:
      "L'utilisation de MediAssist est réservée aux personnes majeures pendant le pilote. Le service fournit une information générale et ne remplace pas une consultation médicale.",
  },
};

export const DOCUMENT_TYPES = Object.keys(DOCUMENTS) as DocumentType[];
