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
import { isDisposableEmail, isReservedEmail } from "../lib/email-policy";
import { sendPasswordResetEmail, sendVerificationEmail } from "../lib/mailer";
import { hashPassword, verifyPassword } from "../lib/password";
import { serializeUser } from "../lib/serializers";
import type { PublicUser } from "../types";
import {
  bumpTokenVersion,
  createEmailVerificationToken,
  createPasswordResetToken,
  createRefreshToken,
  findEmailVerificationForUpdate,
  findPasswordResetForUpdate,
  findRefreshTokenForUpdate,
  findUnverifiedUserByEmail,
  findUserByEmail,
  findUserById,
  insertUser,
  markEmailVerificationUsed,
  markEmailVerified,
  markLoginFailure,
  markLoginSuccess,
  markPasswordResetUsed,
  revokeAllRefreshTokens,
  revokeRefreshToken,
  updateUserProfile,
  type UserRow,
} from "../repositories/users";

const PASSWORD_RESET_TTL_MINUTES = 30;
const EMAIL_VERIFICATION_TTL_HOURS = 24;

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

export interface RegisterResult {
  session: AuthSession;
  // false quand aucun transport email n'est configuré ou que l'envoi a échoué :
  // le frontend prévient l'utilisateur au lieu de l'inviter à consulter sa boîte.
  emailSent: boolean;
}

export async function register(
  input: RegisterInput,
  meta: RequestMeta,
): Promise<RegisterResult> {
  if (isReservedEmail(input.email)) {
    throw new AppError(
      422,
      "VALIDATION_ERROR",
      "Cette adresse email est réservée à la démonstration.",
    );
  }

  if (isDisposableEmail(input.email)) {
    throw new AppError(
      422,
      "VALIDATION_ERROR",
      "Cette adresse email n'est pas acceptée. Utilisez une adresse que vous consultez réellement.",
    );
  }

  const passwordHash = await hashPassword(input.password);
  const ipHash = hashIp(meta.ip);
  const userAgent = normalizeUserAgent(meta.userAgent);

  const result = await withTransaction(async (connection) => {
    const existing = await findUserByEmail(input.email, connection);
    if (existing) {
      throw new AppError(409, "CONFLICT", "Cet email est déjà associé à un compte.");
    }

    let userId: string;
    try {
      userId = await insertUser(connection, {
        username: input.username,
        email: input.email,
        passwordHash,
      });
    } catch (error) {
      if (isDuplicateKey(error, "uq_users_email")) {
        throw new AppError(409, "CONFLICT", "Cet email est déjà associé à un compte.");
      }
      throw error;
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
  });

  // L'échec d'envoi ne bloque pas l'inscription : le compte existe, l'utilisateur
  // peut demander un nouveau lien depuis l'application. Le résultat remonte l'échec
  // pour que l'inscription le signale elle-même.
  const emailSent = await issueEmailVerification(result.user);

  return { session: buildSession(result.user, result.refreshToken), emailSent };
}

async function issueEmailVerification(user: UserRow): Promise<boolean> {
  const token = randomBytes(32).toString("base64url");

  await withTransaction(async (connection) => {
    await createEmailVerificationToken(connection, {
      userId: String(user.id),
      tokenHash: sha256(token),
      expiresAt: new Date(Date.now() + EMAIL_VERIFICATION_TTL_HOURS * 60 * 60 * 1000),
    });
  });

  const emailSent = await sendVerificationEmail(user.email, user.username, token);
  logger.info({ userId: String(user.id), emailSent }, "email_verification_requested");
  return emailSent;
}

/** Consomme un lien de vérification : jeton à usage unique, 24 h de validité. */
export async function verifyEmail(token: string): Promise<void> {
  let userId = "";

  await withTransaction(async (connection) => {
    const stored = await findEmailVerificationForUpdate(connection, sha256(token));
    if (!stored) {
      throw new AppError(
        422,
        "VALIDATION_ERROR",
        "Lien de vérification invalide ou expiré. Demandez un nouvel envoi.",
      );
    }

    await markEmailVerificationUsed(connection, String(stored.id));
    userId = String(stored.user_id);
  });

  await markEmailVerified(userId);
  await audit({
    actorId: userId,
    action: "auth.email_verified",
    resourceType: "user",
    resourceId: userId,
  });
}

/**
 * Renvoie un lien de vérification si besoin. Le résultat d'envoi sert au script
 * de rattrapage interne, jamais à la réponse HTTP : l'exposer révélerait si
 * l'adresse correspond à un compte non vérifié (énumération).
 */
export async function resendVerification(email: string): Promise<boolean> {
  const user = await findUnverifiedUserByEmail(email);
  if (!user) return false;
  return issueEmailVerification(user);
}

export async function login(input: LoginInput, meta: RequestMeta): Promise<LoginResult> {
  const user = await findUserByEmail(input.email);

  // Adresse inconnue, compte supprimé ou compte jetable de démonstration :
  // réponse et coût bcrypt identiques, pour ne révéler aucune existence.
  if (!user || user.status === "deleted" || Number(user.is_demo) === 1) {
    await verifyPassword(input.password, await dummyHash());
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

  // Le mot de passe est vérifié avant de révéler qu'un compte est suspendu :
  // un tiers ne peut pas énumérer les comptes suspendus sans le mot de passe.
  const valid = await verifyPassword(input.password, user.password_hash);
  if (!valid) {
    // Le cinquième échec verrouille le compte ; la tentative suivante renverra 429.
    await markLoginFailure(String(user.id));
    throw new AppError(401, "INVALID_CREDENTIALS", "Email ou mot de passe incorrect.");
  }

  if (user.status === "suspended") {
    throw new AppError(403, "FORBIDDEN", "Ce compte est suspendu.");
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
  if (!user || user.status !== "active" || Number(user.is_demo) === 1) return;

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
