import { createHash, createHmac, randomBytes } from "node:crypto";
import jwt, { type JwtPayload } from "jsonwebtoken";
import { env } from "../config/env";
import type { UserRole } from "../types";

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
export const REFRESH_TOKEN_TTL_DAYS = 30;
export const MAX_FAILED_ATTEMPTS = 5;
export const LOCK_DURATION_MINUTES = 15;

const JWT_ISSUER = "mediassist";
const JWT_AUDIENCE = "mediassist-api";

export interface AccessTokenUser {
  id: string;
  role: UserRole;
}

export interface VerifiedAccessToken {
  sub: string;
  role: UserRole;
}

export function signAccessToken(user: AccessTokenUser): string {
  return jwt.sign({ role: user.role, typ: "access" }, env.JWT_SECRET, {
    subject: String(user.id),
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
  });
}

export function verifyAccessToken(token: string): VerifiedAccessToken | null {
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, {
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    }) as JwtPayload;

    if (payload.typ !== "access" || typeof payload.sub !== "string") return null;
    if (payload.role !== "patient" && payload.role !== "admin") return null;

    return { sub: payload.sub, role: payload.role };
  } catch {
    return null;
  }
}

export function generateRefreshToken(): string {
  return randomBytes(48).toString("base64url");
}

export function refreshTokenExpiry(): Date {
  return new Date(Date.now() + REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
}

export function sha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

/** L'IP n'est jamais stockée en clair : HMAC-SHA256 avec le secret serveur. */
export function hashIp(ip: string | undefined): string | null {
  if (!ip) return null;
  return createHmac("sha256", env.JWT_SECRET).update(ip).digest("hex");
}
