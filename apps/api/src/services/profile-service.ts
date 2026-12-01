import { AppError } from "../errors";
import { audit } from "../lib/audit";
import { decryptText } from "../lib/crypto";
import { hashPassword, verifyPassword } from "../lib/password";
import { parseAnswerMetadata, serializeUser } from "../lib/serializers";
import { toIso } from "../lib/time";
import type { PublicUser } from "../types";
import {
  bumpTokenVersion,
  deleteUser,
  findUserById,
  revokeAllRefreshTokens,
  updateUserProfile,
} from "../repositories/users";
import { listConsentsForUser } from "../repositories/system";
import { listConversationsForExport, listFeedbackForUser } from "../repositories/chat";

export interface UpdateProfileInput {
  username?: string;
  current_password?: string;
  new_password?: string;
}

export async function getProfile(userId: string): Promise<PublicUser> {
  const user = await findUserById(userId);
  if (!user || user.status !== "active") {
    throw new AppError(401, "AUTH_REQUIRED", "Authentification requise.");
  }
  return serializeUser(user);
}

export async function updateProfile(
  userId: string,
  input: UpdateProfileInput,
): Promise<PublicUser> {
  const user = await findUserById(userId);
  if (!user || user.status !== "active") {
    throw new AppError(401, "AUTH_REQUIRED", "Authentification requise.");
  }

  const fields: { username?: string; passwordHash?: string } = {};

  if (input.username !== undefined) {
    fields.username = input.username;
  }

  if (input.new_password !== undefined) {
    if (!input.current_password) {
      throw new AppError(422, "VALIDATION_ERROR", "Le mot de passe actuel est requis.");
    }
    const valid = await verifyPassword(input.current_password, user.password_hash);
    if (!valid) {
      throw new AppError(422, "VALIDATION_ERROR", "Le mot de passe actuel est incorrect.");
    }
    fields.passwordHash = await hashPassword(input.new_password);
  }

  if (fields.username === undefined && fields.passwordHash === undefined) {
    throw new AppError(422, "VALIDATION_ERROR", "Aucune modification fournie.");
  }

  await updateUserProfile(userId, fields);

  if (fields.passwordHash) {
    await revokeAllRefreshTokens(userId);
    // Les jetons d'accès existants cessent d'être valides immédiatement.
    await bumpTokenVersion(userId);
  }

  await audit({
    actorId: userId,
    action: "profile.updated",
    resourceType: "user",
    resourceId: userId,
    metadata: {
      username_changed: fields.username !== undefined,
      password_changed: fields.passwordHash !== undefined,
    },
  });

  return getProfile(userId);
}

export async function exportProfile(userId: string): Promise<Record<string, unknown>> {
  const user = await findUserById(userId);
  if (!user) {
    throw new AppError(401, "AUTH_REQUIRED", "Authentification requise.");
  }

  const [consents, rows, feedback] = await Promise.all([
    listConsentsForUser(userId),
    listConversationsForExport(userId),
    listFeedbackForUser(userId),
  ]);

  const conversations = new Map<
    string,
    {
      id: string;
      title: string;
      created_at: string | null;
      updated_at: string | null;
      messages: Array<Record<string, unknown>>;
    }
  >();

  for (const row of rows) {
    const conversationId = String(row.conversation_id);
    let conversation = conversations.get(conversationId);
    if (!conversation) {
      conversation = {
        id: conversationId,
        title: decryptText(row.conversation_title),
        created_at: toIso(row.conversation_created_at),
        updated_at: toIso(row.conversation_updated_at),
        messages: [],
      };
      conversations.set(conversationId, conversation);
    }

    if (row.message_id && row.role) {
      const parsed = row.role === "assistant" ? parseAnswerMetadata(row.metadata) : null;
      conversation.messages.push({
        id: String(row.message_id),
        role: row.role,
        content: row.content ? decryptText(row.content) : "",
        summary: parsed?.summary ?? null,
        sections: parsed?.sections ?? [],
        urgency: row.urgency,
        created_at: toIso(row.message_created_at),
      });
    }
  }

  return {
    exported_at: new Date().toISOString(),
    user: serializeUser(user),
    consents: consents.map((consent) => ({
      document_type: consent.document_type,
      document_version: consent.document_version,
      accepted_at: toIso(consent.accepted_at),
    })),
    conversations: [...conversations.values()],
    feedback: feedback.map((entry) => ({
      message_id: String(entry.message_id),
      rating: entry.rating,
      comment: entry.comment ? decryptText(entry.comment) : null,
      created_at: toIso(entry.created_at),
    })),
  };
}

export async function deleteAccount(
  userId: string,
  password: string,
  confirmation: string,
): Promise<void> {
  if (confirmation !== "SUPPRIMER") {
    throw new AppError(422, "VALIDATION_ERROR", "La confirmation doit être « SUPPRIMER ».");
  }

  const user = await findUserById(userId);
  if (!user) {
    throw new AppError(401, "AUTH_REQUIRED", "Authentification requise.");
  }

  const valid = await verifyPassword(password, user.password_hash);
  if (!valid) {
    throw new AppError(422, "VALIDATION_ERROR", "Le mot de passe est incorrect.");
  }

  await audit({
    actorId: userId,
    action: "profile.deleted",
    resourceType: "user",
    resourceId: userId,
  });

  // Suppression physique : conversations, messages, consentements, quotas,
  // feedback, jetons et événements d'urgence partent en cascade.
  const deleted = await deleteUser(userId);
  if (!deleted) {
    throw new AppError(500, "INTERNAL_ERROR", "Le compte n'a pas pu être supprimé.");
  }
}
