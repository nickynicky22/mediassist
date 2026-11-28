import { DOCUMENTS, DOCUMENT_TYPES } from "../config/documents";
import { AppError } from "../errors";
import { audit } from "../lib/audit";
import { toIso } from "../lib/time";
import type { DocumentType } from "../types";
import { hasConsent, listConsentsForUser, upsertConsent } from "../repositories/system";

export interface ConsentView {
  document_type: DocumentType;
  title: string;
  current_version: string;
  accepted_version: string | null;
  accepted_at: string | null;
  text: string;
}

export async function listConsents(userId: string): Promise<ConsentView[]> {
  const accepted = await listConsentsForUser(userId);

  return DOCUMENT_TYPES.map((type) => {
    const document = DOCUMENTS[type];
    const matches = accepted.filter((row) => row.document_type === type);
    const latest = matches[0] ?? null;

    return {
      document_type: type,
      title: document.title,
      current_version: document.version,
      accepted_version: latest?.document_version ?? null,
      accepted_at: toIso(latest?.accepted_at ?? null),
      text: document.text,
    };
  });
}

export async function acceptConsent(
  userId: string,
  documentType: DocumentType,
  version: string,
  ipHash: string | null,
): Promise<void> {
  const document = DOCUMENTS[documentType];
  if (!document) {
    throw new AppError(422, "VALIDATION_ERROR", "Type de document inconnu.");
  }
  if (document.version !== version) {
    throw new AppError(422, "VALIDATION_ERROR", "Cette version du document n'est plus en vigueur.");
  }

  await upsertConsent(userId, documentType, version, ipHash);
  await audit({
    actorId: userId,
    action: "consent.accepted",
    resourceType: "consent",
    ipHash,
    metadata: { document_type: documentType, document_version: version },
  });
}

export async function hasCurrentConsent(
  userId: string,
  documentType: DocumentType,
  version: string,
): Promise<boolean> {
  return hasConsent(userId, documentType, version);
}
