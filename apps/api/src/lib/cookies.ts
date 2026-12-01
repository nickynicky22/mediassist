import type { Response } from "express";
import { env } from "../config/env";

export const REFRESH_COOKIE = "mediassist_refresh";
export const CSRF_COOKIE = "mediassist_csrf";

const REFRESH_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;
const CSRF_MAX_AGE_SECONDS = 2 * 60 * 60;

/** Le jeton CSRF est lisible par le JavaScript du frontend : c'est le principe du double envoi. */
const REFRESH_PATH = "/api/v1/auth";

export function parseCookies(header: string | undefined): Record<string, string> {
  if (!header) return {};

  const cookies: Record<string, string> = {};
  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator === -1) continue;
    const name = part.slice(0, separator).trim();
    if (!name) continue;
    try {
      cookies[name] = decodeURIComponent(part.slice(separator + 1).trim());
    } catch {
      cookies[name] = part.slice(separator + 1).trim();
    }
  }
  return cookies;
}

interface CookieOptions {
  maxAgeSeconds: number;
  httpOnly: boolean;
  path: string;
}

function serialize(name: string, value: string, options: CookieOptions): string {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    `Path=${options.path}`,
    `Max-Age=${options.maxAgeSeconds}`,
    // Strict : le navigateur n'envoie jamais ces cookies depuis un site tiers.
    "SameSite=Strict",
  ];
  if (options.httpOnly) parts.push("HttpOnly");
  // Le staging doit se comporter comme la production ; seul le développement local
  // en HTTP reste sans Secure, et la suite de tests tourne en NODE_ENV=test.
  if (env.NODE_ENV === "production" || env.NODE_ENV === "staging") parts.push("Secure");
  return parts.join("; ");
}

export function setRefreshCookie(res: Response, token: string): void {
  res.append(
    "Set-Cookie",
    serialize(REFRESH_COOKIE, token, {
      maxAgeSeconds: REFRESH_MAX_AGE_SECONDS,
      httpOnly: true,
      path: REFRESH_PATH,
    }),
  );
}

export function clearRefreshCookie(res: Response): void {
  res.append(
    "Set-Cookie",
    serialize(REFRESH_COOKIE, "", {
      maxAgeSeconds: 0,
      httpOnly: true,
      path: REFRESH_PATH,
    }),
  );
}

export function setCsrfCookie(res: Response, token: string): void {
  res.append(
    "Set-Cookie",
    serialize(CSRF_COOKIE, token, {
      maxAgeSeconds: CSRF_MAX_AGE_SECONDS,
      httpOnly: false,
      path: "/",
    }),
  );
}

export function clearCsrfCookie(res: Response): void {
  res.append(
    "Set-Cookie",
    serialize(CSRF_COOKIE, "", {
      maxAgeSeconds: 0,
      httpOnly: false,
      path: "/",
    }),
  );
}
