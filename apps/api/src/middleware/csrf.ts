import { randomBytes, timingSafeEqual } from "node:crypto";
import type { Request, RequestHandler } from "express";
import { env } from "../config/env";
import { AppError } from "../errors";
import { CSRF_COOKIE, parseCookies, setCsrfCookie } from "../lib/cookies";

/** Jeton aléatoire remis au navigateur dans un cookie lisible (double envoi). */
export function issueCsrfToken(): string {
  return randomBytes(32).toString("base64url");
}

/** Retourne le jeton existant ou en crée un nouveau et le dépose en cookie. */
export function ensureCsrfToken(req: Request, res: import("express").Response): string {
  const existing = parseCookies(req.headers.cookie)[CSRF_COOKIE];
  if (existing) return existing;

  const token = issueCsrfToken();
  setCsrfCookie(res, token);
  return token;
}

function allowedOrigins(): string[] {
  return env.CORS_ORIGIN.split(",")
    .map((origin) => origin.trim().replace(/\/$/, ""))
    .filter(Boolean);
}

function isAllowedOrigin(origin: string): boolean {
  if (env.CORS_ORIGIN.trim() === "*") return true;
  return allowedOrigins().includes(origin.replace(/\/$/, ""));
}

function safeEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  if (leftBuffer.length !== rightBuffer.length) return false;
  return timingSafeEqual(leftBuffer, rightBuffer);
}

/**
 * Protège les routes qui s'appuient sur le cookie de session : le jeton de l'en-tête
 * doit correspondre au cookie, et une origine étrangère est refusée quand elle est fournie.
 */
export const requireCsrf: RequestHandler = (req, _res, next) => {
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[CSRF_COOKIE];
  const headerToken = req.header("x-csrf-token");

  if (!cookieToken || !headerToken || !safeEqual(cookieToken, headerToken)) {
    next(
      new AppError(
        403,
        "CSRF_INVALID",
        "Jeton de protection manquant ou invalide. Rechargez la page puis réessayez.",
      ),
    );
    return;
  }

  const origin = req.header("origin");
  if (origin && !isAllowedOrigin(origin)) {
    next(new AppError(403, "CSRF_INVALID", "Origine non autorisée pour cette action."));
    return;
  }

  next();
};
