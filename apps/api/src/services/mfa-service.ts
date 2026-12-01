import { AppError } from "../errors";
import { audit } from "../lib/audit";
import {
  ACCESS_TOKEN_TTL_SECONDS,
  generateRefreshToken,
  hashIp,
  refreshTokenExpiry,
  sha256,
  signAccessToken,
  verifyMfaChallenge,
} from "../lib/auth";
import { decryptText, encryptText } from "../lib/crypto";
import { withTransaction } from "../lib/db";
import { serializeUser } from "../lib/serializers";
import {
  buildOtpauthUrl,
  generateRecoveryCodes,
  generateTotpSecret,
  verifyTotp,
} from "../lib/totp";
import {
  consumeRecoveryCode,
  disableTotp,
  enableTotp,
  replaceRecoveryCodes,
  setTotpSecret,
} from "../repositories/mfa";
import {
  createRefreshToken,
  findUserById,
  markLoginSuccess,
  type UserRow,
} from "../repositories/users";
import type { AuthSession } from "./auth-service";

function normalizeRecoveryCode(code: string): string {
  return code.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
}

async function activeUser(userId: string): Promise<UserRow> {
  const user = await findUserById(userId);
  if (!user || user.status !== "active") {
    throw new AppError(401, "AUTH_REQUIRED", "Authentification requise.");
  }
  return user;
}

async function verifySecondFactor(user: UserRow, code: string): Promise<boolean> {
  if (!user.totp_secret) return false;

  if (verifyTotp(decryptText(user.totp_secret), code)) return true;

  const normalized = normalizeRecoveryCode(code);
  if (normalized.length < 8) return false;
  return consumeRecoveryCode(String(user.id), sha256(normalized));
}

export interface MfaSetup {
  secret: string;
  otpauth_url: string;
}

/** Prépare un secret sans l'activer : la 2FA ne devient effective qu'après vérification. */
export async function startMfaSetup(userId: string): Promise<MfaSetup> {
  const user = await activeUser(userId);
  if (user.totp_enabled_at) {
    throw new AppError(409, "ALREADY_ENABLED", "La double authentification est déjà active.");
  }

  const secret = generateTotpSecret();
  await setTotpSecret(String(user.id), encryptText(secret));

  return { secret, otpauth_url: buildOtpauthUrl(secret, user.email) };
}

export async function enableMfa(userId: string, code: string): Promise<{ recovery_codes: string[] }> {
  const user = await activeUser(userId);
  if (user.totp_enabled_at) {
    throw new AppError(409, "ALREADY_ENABLED", "La double authentification est déjà active.");
  }
  if (!user.totp_secret) {
    throw new AppError(409, "SETUP_REQUIRED", "Commencez par générer un secret.");
  }
  if (!verifyTotp(decryptText(user.totp_secret), code)) {
    throw new AppError(422, "INVALID_CODE", "Code de vérification incorrect.");
  }

  const recoveryCodes = generateRecoveryCodes();
  await withTransaction(async (connection) => {
    await enableTotp(String(user.id), connection);
    await replaceRecoveryCodes(
      String(user.id),
      recoveryCodes.map((item) => sha256(normalizeRecoveryCode(item))),
      connection,
    );
  });

  await audit({
    actorId: String(user.id),
    action: "auth.mfa_enabled",
    resourceType: "user",
    resourceId: String(user.id),
  });

  return { recovery_codes: recoveryCodes };
}

export async function disableMfa(userId: string, code: string): Promise<void> {
  const user = await activeUser(userId);
  if (!user.totp_enabled_at) {
    throw new AppError(409, "MFA_NOT_ENABLED", "La double authentification n'est pas active.");
  }
  if (!(await verifySecondFactor(user, code))) {
    throw new AppError(422, "INVALID_CODE", "Code de vérification incorrect.");
  }

  await disableTotp(String(user.id));

  await audit({
    actorId: String(user.id),
    action: "auth.mfa_disabled",
    resourceType: "user",
    resourceId: String(user.id),
  });
}

export interface MfaLoginMeta {
  ip?: string;
  userAgent?: string;
}

/** Échange un défi valide + code TOTP/code de secours contre une session complète. */
export async function verifyMfaLogin(
  challengeToken: string,
  code: string,
  meta: MfaLoginMeta,
): Promise<AuthSession> {
  const challenge = verifyMfaChallenge(challengeToken);
  if (!challenge) {
    throw new AppError(401, "TOKEN_EXPIRED", "Vérification expirée. Reconnectez-vous.");
  }

  const user = await findUserById(challenge.sub);
  if (!user || user.status !== "active") {
    throw new AppError(401, "AUTH_REQUIRED", "Authentification requise.");
  }
  if (Number(user.token_version ?? 0) !== challenge.tokenVersion) {
    throw new AppError(401, "TOKEN_EXPIRED", "Vérification expirée. Reconnectez-vous.");
  }
  if (!user.totp_enabled_at) {
    throw new AppError(409, "MFA_NOT_ENABLED", "La double authentification n'est pas active.");
  }
  if (!(await verifySecondFactor(user, code))) {
    throw new AppError(401, "INVALID_CODE", "Code de vérification incorrect.");
  }

  const refreshToken = generateRefreshToken();
  await withTransaction(async (connection) => {
    await createRefreshToken(connection, {
      userId: String(user.id),
      tokenHash: sha256(refreshToken),
      userAgent: meta.userAgent ? meta.userAgent.slice(0, 255) : null,
      ipHash: hashIp(meta.ip),
      expiresAt: refreshTokenExpiry(),
    });
  });
  await markLoginSuccess(String(user.id));

  await audit({
    actorId: String(user.id),
    action: "auth.mfa_login",
    resourceType: "user",
    resourceId: String(user.id),
  });

  return {
    access_token: signAccessToken({
      id: String(user.id),
      role: user.role,
      tokenVersion: Number(user.token_version ?? 0),
    }),
    refresh_token: refreshToken,
    expires_in: ACCESS_TOKEN_TTL_SECONDS,
    user: serializeUser(user),
  };
}
