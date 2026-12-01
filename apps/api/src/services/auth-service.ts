import { randomBytes } from "node:crypto";
import { AppError } from "../errors";
import {
  ACCESS_TOKEN_TTL_SECONDS,
  generateRefreshToken,
  MFA_CHALLENGE_TTL_SECONDS,
  signMfaChallenge,
  hashIp,
  refreshTokenExpiry,
  sha256,
  signAccessToken,
} from "../lib/auth";
import { audit } from "../lib/audit";
import { isDuplicateKey, withTransaction } from "../lib/db";
import { logger } from "../lib/logger";
import { sendPasswordResetEmail } from "../lib/mailer";
import { hashPassword, verifyPassword } from "../lib/password";
import { serializeUser } from "../lib/serializers";
import type { PublicUser } from "../types";
import {
  bumpTokenVersion,
  createPasswordResetToken,
  createRefreshToken,
  findInvitationForUpdate,
  findPasswordResetForUpdate,
  findRefreshTokenForUpdate,
  findUserByEmail,
  findUserById,
  insertUser,
  markInvitationUsed,
  markLoginFailure,
  markLoginSuccess,
  markPasswordResetUsed,
  revokeAllRefreshTokens,
  revokeRefreshToken,
  selectUsedSlotsForUpdate,
  updateUserProfile,
  type UserRow,
} from "../repositories/users";

const PASSWORD_RESET_TTL_MINUTES = 30;

export interface RequestMeta {
  ip?: string;
  userAgent?: string;
}

export interface AuthSession {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  user: PublicUser;
}

export interface RegisterInput {
  invitation_code: string;
  username: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export type LoginResult =
  | { mfa_required: true; challenge_token: string; expires_in: number }
  | { mfa_required: false; session: AuthSession };

const dummyHashes = new Map<string, Promise<string>>();

function dummyHash(): Promise<string> {
  let pending = dummyHashes.get("dummy");
  if (!pending) {
    pending = hashPassword("mediassist-invalid-password");
    dummyHashes.set("dummy", pending);
  }
  return pending;
}

function sessionUser(user: UserRow): PublicUser {
  return serializeUser(user);
}

function buildSession(user: UserRow, refreshToken: string): AuthSession {
  return {
    access_token: signAccessToken({
      id: String(user.id),
      role: user.role,
      tokenVersion: Number(user.token_version ?? 0),
    }),
    refresh_token: refreshToken,
    expires_in: ACCESS_TOKEN_TTL_SECONDS,
    user: sessionUser(user),
  };
}

function normalizeUserAgent(userAgent: string | undefined): string | null {
  if (!userAgent) return null;
  return userAgent.slice(0, 255);
}

function lockSeconds(user: UserRow): number {
  if (!user.locked_until) return 0;
  return Math.max(1, Math.ceil((new Date(user.locked_until).getTime() - Date.now()) / 1000));
}

export async function register(input: RegisterInput, meta: RequestMeta): Promise<AuthSession> {
  const passwordHash = await hashPassword(input.password);
  const ipHash = hashIp(meta.ip);
  const userAgent = normalizeUserAgent(meta.userAgent);

  const result = await withTransaction(async (connection) => {
    const invitation = await findInvitationForUpdate(connection, sha256(input.invitation_code));
    if (!invitation) {
      throw new AppError(409, "INVITATION_INVALID", "Code d'invitation invalide, utilisé ou expiré.");
    }
    if (invitation.email && invitation.email.toLowerCase() !== input.email) {
      throw new AppError(409, "INVITATION_INVALID", "Ce code d'invitation ne correspond pas à cet email.");
    }

    const usedSlots = new Set(await selectUsedSlotsForUpdate(connection));
    let slot: number | null = null;
    for (const candidate of [1, 2, 3]) {
      if (!usedSlots.has(candidate)) {
        slot = candidate;
        break;
      }
    }
    if (slot === null) {
      throw new AppError(409, "ACCOUNT_LIMIT_REACHED", "Les trois comptes du pilote existent déjà.");
    }

    const existing = await findUserByEmail(input.email, connection);
    if (existing) {
      throw new AppError(409, "CONFLICT", "Cet email est déjà associé à un compte.");
    }

    let userId: string;
    try {
      userId = await insertUser(connection, {
        slot,
        username: input.username,
        email: input.email,
        passwordHash,
      });
    } catch (error) {
      if (isDuplicateKey(error, "uq_users_email")) {
        throw new AppError(409, "CONFLICT", "Cet email est déjà associé à un compte.");
      }
      if (isDuplicateKey(error, "uq_users_slot")) {
        throw new AppError(409, "ACCOUNT_LIMIT_REACHED", "Les trois comptes du pilote existent déjà.");
      }
      throw error;
    }

    if (!(await markInvitationUsed(connection, invitation.id))) {
      throw new AppError(409, "INVITATION_INVALID", "Ce code d'invitation a déjà été utilisé.");
    }

    const user = await findUserById(userId, connection);
    if (!user) {
      throw new AppError(500, "INTERNAL_ERROR", "Le compte n'a pas pu être créé.");
    }

    const refreshToken = generateRefreshToken();
    await createRefreshToken(connection, {
      userId,
      tokenHash: sha256(refreshToken),
      userAgent,
      ipHash,
      expiresAt: refreshTokenExpiry(),
    });

    return { user, refreshToken };
  });

  await audit({
    actorId: String(result.user.id),
    action: "auth.register",
    resourceType: "user",
    resourceId: String(result.user.id),
    ipHash,
    metadata: { slot: result.user.slot },
  });

  return buildSession(result.user, result.refreshToken);
}

export async function login(input: LoginInput, meta: RequestMeta): Promise<LoginResult> {
  const user = await findUserByEmail(input.email);

  if (!user) {
    await verifyPassword(input.password, await dummyHash());
    throw new AppError(401, "INVALID_CREDENTIALS", "Email ou mot de passe incorrect.");
  }

  if (user.status === "suspended") {
    throw new AppError(403, "FORBIDDEN", "Ce compte est suspendu.");
  }
  if (user.status === "deleted") {
    throw new AppError(401, "INVALID_CREDENTIALS", "Email ou mot de passe incorrect.");
  }

  if (user.locked_until && new Date(user.locked_until).getTime() > Date.now()) {
    throw new AppError(
      429,
      "RATE_LIMITED",
      "Trop de tentatives. Réessayez après le délai indiqué.",
      lockSeconds(user),
    );
  }

  const valid = await verifyPassword(input.password, user.password_hash);
  if (!valid) {
    // Le cinquième échec verrouille le compte ; la tentative suivante renverra 429.
    await markLoginFailure(String(user.id));
    throw new AppError(401, "INVALID_CREDENTIALS", "Email ou mot de passe incorrect.");
  }

  // 2FA active : le mot de passe seul ne crée aucune session.
  if (user.totp_enabled_at) {
    await markLoginSuccess(String(user.id));
    return {
      mfa_required: true,
      challenge_token: signMfaChallenge({
        id: String(user.id),
        tokenVersion: Number(user.token_version ?? 0),
      }),
      expires_in: MFA_CHALLENGE_TTL_SECONDS,
    };
  }

  const refreshToken = generateRefreshToken();
  await withTransaction(async (connection) => {
    await markLoginSuccess(String(user.id));
    await createRefreshToken(connection, {
      userId: String(user.id),
      tokenHash: sha256(refreshToken),
      userAgent: normalizeUserAgent(meta.userAgent),
      ipHash: hashIp(meta.ip),
      expiresAt: refreshTokenExpiry(),
    });
  });

  await audit({
    actorId: String(user.id),
    action: "auth.login",
    resourceType: "user",
    resourceId: String(user.id),
    ipHash: hashIp(meta.ip),
  });

  return {
    mfa_required: false,
    session: buildSession(
      { ...user, failed_attempts: 0, locked_until: null, last_login_at: new Date() },
      refreshToken,
    ),
  };
}

export async function refreshSession(token: string, meta: RequestMeta): Promise<AuthSession> {
  // Les révocations doivent être commitées même quand la session est refusée :
  // on retourne un résultat au lieu de lever une erreur dans la transaction.
  const outcome = await withTransaction(async (connection) => {
    const stored = await findRefreshTokenForUpdate(connection, sha256(token));
    if (!stored) {
      return { ok: false as const, reason: "invalid" as const };
    }

    if (stored.revoked_at) {
      // Réutilisation d'un jeton déjà tourné : on révoque toute la famille.
      await revokeAllRefreshTokens(String(stored.user_id), connection);
      return { ok: false as const, reason: "reuse" as const };
    }

    if (new Date(stored.expires_at).getTime() <= Date.now()) {
      return { ok: false as const, reason: "expired" as const };
    }

    const user = await findUserById(String(stored.user_id), connection);
    if (!user || user.status !== "active") {
      await revokeAllRefreshTokens(String(stored.user_id), connection);
      return { ok: false as const, reason: "inactive" as const };
    }

    await revokeRefreshToken(connection, String(stored.id));
    const refreshToken = generateRefreshToken();
    await createRefreshToken(connection, {
      userId: String(user.id),
      tokenHash: sha256(refreshToken),
      userAgent: normalizeUserAgent(meta.userAgent),
      ipHash: hashIp(meta.ip),
      expiresAt: refreshTokenExpiry(),
    });

    return { ok: true as const, user, refreshToken };
  });

  if (!outcome.ok) {
    throw new AppError(401, "TOKEN_EXPIRED", "Session expirée. Reconnectez-vous.");
  }

  return buildSession(outcome.user, outcome.refreshToken);
}

export async function logout(userId: string, token: string): Promise<void> {
  await withTransaction(async (connection) => {
    const stored = await findRefreshTokenForUpdate(connection, sha256(token));
    if (stored && String(stored.user_id) === userId && !stored.revoked_at) {
      await revokeRefreshToken(connection, String(stored.id));
    }
    // Invalide aussi le jeton d'accès en cours : une déconnexion est immédiate.
    await bumpTokenVersion(userId, connection);
  });

  await audit({
    actorId: userId,
    action: "auth.logout",
    resourceType: "user",
    resourceId: userId,
  });
}

export async function forgotPassword(email: string): Promise<void> {
  const user = await findUserByEmail(email);
  if (!user || user.status !== "active") return;

  const token = randomBytes(32).toString("base64url");
  await withTransaction(async (connection) => {
    await createPasswordResetToken(connection, {
      userId: String(user.id),
      tokenHash: sha256(token),
      expiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_MINUTES * 60 * 1000),
    });
  });

  const emailSent = await sendPasswordResetEmail(user.email, user.username, token);
  logger.info({ userId: String(user.id), emailSent }, "password_reset_requested");
}

export async function resetPassword(token: string, newPassword: string): Promise<void> {
  const passwordHash = await hashPassword(newPassword);

  await withTransaction(async (connection) => {
    const stored = await findPasswordResetForUpdate(connection, sha256(token));
    if (!stored) {
      throw new AppError(422, "VALIDATION_ERROR", "Jeton de réinitialisation invalide ou expiré.");
    }

    // Même connexion que la consommation du jeton : le mot de passe et le jeton
    // changent ensemble, jamais l'un sans l'autre.
    await updateUserProfile(String(stored.user_id), { passwordHash }, connection);
    await markPasswordResetUsed(connection, String(stored.id));
    await revokeAllRefreshTokens(String(stored.user_id), connection);
    await bumpTokenVersion(String(stored.user_id), connection);
  });
}

export async function getCurrentUser(userId: string): Promise<PublicUser> {
  const user = await findUserById(userId);
  if (!user || user.status !== "active") {
    throw new AppError(401, "AUTH_REQUIRED", "Authentification requise.");
  }
  return sessionUser(user);
}
