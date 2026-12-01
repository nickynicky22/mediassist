import { randomBytes } from "node:crypto";
import { AppError } from "../errors";
import { getConfig } from "../lib/app-config";
import { audit } from "../lib/audit";
import { sha256 } from "../lib/auth";
import { withTransaction } from "../lib/db";
import { sendInvitationEmail } from "../lib/mailer";
import { verifyPassword } from "../lib/password";
import { toIso, utcToday } from "../lib/time";
import {
  getMetrics,
  listAuditLogs,
  listUsage,
  upsertConfig,
  type AuditLogRow,
} from "../repositories/admin";
import { resetMfa } from "../repositories/mfa";
import {
  bumpTokenVersion,
  findUserById,
  insertInvitation,
  listUsers as listUserRows,
  revokeAllRefreshTokens,
  updateUserStatus,
  type AdminUserRow,
} from "../repositories/users";

export interface AdminUserView {
  id: string;
  slot: number | null;
  username: string;
  email: string;
  role: string;
  status: string;
  created_at: string | null;
  last_login_at: string | null;
  locked_until: string | null;
}

export interface AdminMetrics {
  users_total: number;
  users_active: number;
  users_suspended: number;
  conversations_total: number;
  messages_total: number;
  questions_today: number;
  emergencies_7d: number;
  messages_blocked: number;
  sources_approved: number;
}

export interface AiConfigView {
  ai_enabled: boolean;
  ai_mode: "simulated" | "real";
  ai_model: string | null;
  ai_temperature: number;
  daily_question_quota: number;
  prompt_version: string;
}

function view(row: AdminUserRow): AdminUserView {
  return {
    id: String(row.id),
    slot: row.slot,
    username: row.username,
    email: row.email,
    role: row.role,
    status: row.status,
    created_at: toIso(row.created_at),
    last_login_at: toIso(row.last_login_at),
    locked_until: toIso(row.locked_until),
  };
}

function parseMetadata(value: unknown): Record<string, unknown> | null {
  if (!value) return null;
  if (typeof value === "object") return value as Record<string, unknown>;
  if (typeof value !== "string") return null;
  try {
    return JSON.parse(value) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function logView(row: AuditLogRow) {
  return {
    id: String(row.id),
    actor_id: row.actor_id ? String(row.actor_id) : null,
    actor_username: row.actor_username,
    action: row.action,
    resource_type: row.resource_type,
    resource_id: row.resource_id ? String(row.resource_id) : null,
    metadata: parseMetadata(row.metadata),
    created_at: toIso(row.created_at),
  };
}

export async function getUsers(limit: number): Promise<AdminUserView[]> {
  const rows = await listUserRows(limit);
  return rows.map(view);
}

export async function createInvitation(
  adminId: string,
  input: { email?: string; expires_in_days: number },
  ipHash: string | null,
): Promise<{
  code: string;
  email: string | null;
  expires_at: string;
  email_sent: boolean;
}> {
  const code = `inv_${randomBytes(18).toString("base64url")}`;
  const expiresAt = new Date(Date.now() + input.expires_in_days * 24 * 60 * 60 * 1000);
  const invitationId = await insertInvitation({
    email: input.email ?? null,
    codeHash: sha256(code),
    createdBy: adminId,
    expiresAt,
  });

  let emailSent = false;
  if (input.email) {
    emailSent = await sendInvitationEmail(input.email, code, expiresAt);
  }

  await audit({
    actorId: adminId,
    action: "admin.invitation_created",
    resourceType: "invitation",
    resourceId: invitationId,
    ipHash,
    metadata: {
      expires_at: expiresAt.toISOString(),
      email_attached: Boolean(input.email),
      email_sent: emailSent,
    },
  });

  return {
    code,
    email: input.email ?? null,
    expires_at: expiresAt.toISOString(),
    email_sent: emailSent,
  };
}

export async function setUserStatus(
  adminId: string,
  targetId: string,
  status: "active" | "suspended",
  ipHash: string | null,
): Promise<AdminUserView> {
  if (adminId === targetId) {
    throw new AppError(
      422,
      "VALIDATION_ERROR",
      "Vous ne pouvez pas modifier le statut de votre propre compte.",
    );
  }

  const target = await findUserById(targetId);
  if (!target || target.status === "deleted") {
    throw new AppError(404, "NOT_FOUND", "Compte introuvable.");
  }

  await updateUserStatus(targetId, status);
  if (status === "suspended") {
    await revokeAllRefreshTokens(targetId);
  }

  await audit({
    actorId: adminId,
    action: "admin.user_status_changed",
    resourceType: "user",
    resourceId: targetId,
    ipHash,
    metadata: { status },
  });

  const updated = await findUserById(targetId);
  if (!updated) {
    throw new AppError(404, "NOT_FOUND", "Compte introuvable.");
  }
  return view(updated);
}

/**
 * Réinitialisation de secours de la 2FA d'un compte dont l'appareil est perdu.
 *
 * Garanties : administrateur authentifié, mot de passe administrateur exigé
 * (re-authentification), confirmation explicite, interdiction de réinitialiser
 * son propre compte, sessions du compte cible révoquées, action auditée.
 */
export async function resetUserMfa(
  adminId: string,
  targetId: string,
  password: string,
  ipHash: string | null,
): Promise<AdminUserView> {
  if (adminId === targetId) {
    throw new AppError(
      422,
      "SELF_RESET_FORBIDDEN",
      "Un administrateur ne peut pas réinitialiser sa propre double authentification.",
    );
  }

  const admin = await findUserById(adminId);
  if (!admin || admin.status !== "active") {
    throw new AppError(401, "AUTH_REQUIRED", "Authentification requise.");
  }

  const validPassword = await verifyPassword(password, admin.password_hash);
  if (!validPassword) {
    throw new AppError(422, "VALIDATION_ERROR", "Mot de passe administrateur incorrect.");
  }

  const target = await findUserById(targetId);
  if (!target || target.status === "deleted") {
    throw new AppError(404, "NOT_FOUND", "Compte introuvable.");
  }
  if (!target.totp_enabled_at) {
    throw new AppError(
      409,
      "MFA_NOT_ENABLED",
      "Ce compte n'a pas de double authentification active.",
    );
  }

  await withTransaction(async (connection) => {
    await resetMfa(targetId, connection);
    // Les sessions existantes du compte récupéré sont révoquées.
    await bumpTokenVersion(targetId, connection);
  });

  await audit({
    actorId: adminId,
    action: "admin.mfa_reset",
    resourceType: "user",
    resourceId: targetId,
    ipHash,
    metadata: { reason: "locked_out", recovery_codes_deleted: true },
  });

  const updated = await findUserById(targetId);
  if (!updated) {
    throw new AppError(404, "NOT_FOUND", "Compte introuvable.");
  }
  return view(updated);
}

export async function metrics(): Promise<AdminMetrics> {
  const row = await getMetrics();
  return {
    users_total: Number(row.users_total),
    users_active: Number(row.users_active),
    users_suspended: Number(row.users_suspended),
    conversations_total: Number(row.conversations_total),
    messages_total: Number(row.messages_total),
    questions_today: Number(row.questions_today),
    emergencies_7d: Number(row.emergencies_7d),
    messages_blocked: Number(row.messages_blocked),
    sources_approved: Number(row.sources_approved),
  };
}

function assertIsoDate(date: string): void {
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    throw new AppError(422, "VALIDATION_ERROR", "Date invalide.");
  }
}

export async function usage(date: string | undefined, limit: number) {
  const day = date ?? utcToday();
  assertIsoDate(day);

  const rows = await listUsage(day, limit);
  return {
    date: day,
    items: rows.map((row) => ({
      user_id: String(row.user_id),
      slot: row.slot,
      username: row.username,
      email: row.email,
      request_count: Number(row.request_count),
    })),
  };
}

export async function logs(limit: number) {
  const rows = await listAuditLogs(limit);
  return { items: rows.map(logView) };
}

export async function getAiConfig(): Promise<AiConfigView> {
  return {
    ai_enabled: await getConfig<boolean>("ai_enabled", true),
    ai_mode: await getConfig<"simulated" | "real">("ai_mode", "simulated"),
    ai_model: await getConfig<string | null>("ai_model", null),
    ai_temperature: await getConfig<number>("ai_temperature", 0.2),
    daily_question_quota: await getConfig<number>("daily_question_quota", 20),
    prompt_version: await getConfig<string>("prompt_version", "1.0.0"),
  };
}

export async function updateAiConfig(
  adminId: string,
  input: {
    ai_enabled?: boolean;
    ai_mode?: "simulated" | "real";
    ai_model?: string | null;
    ai_temperature?: number;
    daily_question_quota?: number;
  },
  ipHash: string | null,
): Promise<AiConfigView> {
  const entries = Object.entries(input).filter(([, value]) => value !== undefined);
  for (const [key, value] of entries) {
    await upsertConfig(key, value, adminId);
  }

  await audit({
    actorId: adminId,
    action: "admin.ai_config_updated",
    resourceType: "app_config",
    ipHash,
    metadata: { keys: entries.map(([key]) => key) },
  });

  return getAiConfig();
}
