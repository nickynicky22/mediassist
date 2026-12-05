import { createHash } from "node:crypto";
import type { Request, RequestHandler, Response } from "express";
import type { RowDataPacket } from "mysql2/promise";
import { AppError } from "../errors";
import { execute, query } from "../lib/db";
import type { AuthContext } from "../types";

export interface RateLimitOptions {
  limit: number;
  windowMs: number;
  key: (req: Request, res: Response) => string;
  message?: string;
}

interface RateLimitRow extends RowDataPacket {
  hits: number;
  window_start: Date;
}

interface Decision {
  allowed: boolean;
  remaining: number;
  retryAfter: number;
}

let requestsSinceCleanup = 0;

/** `rate_limits.rate_key` fait 191 caractères : une clé trop longue (adresse
 * email non validée) faisait échouer l'INSERT, donc répondre 500. Les clés
 * longues sont hachées : longueur bornée, aucun compteur partagé à tort. */
const MAX_KEY_LENGTH = 191;

function boundedKey(raw: string): string {
  if (raw.length <= MAX_KEY_LENGTH) return raw;
  return `h:${createHash("sha256").update(raw, "utf8").digest("hex")}`;
}

/**
 * Compteur atomique partagé par toutes les instances : le compteur survit au
 * redémarrage et reste correct derrière plusieurs processus (BUG-10).
 */
async function consume(rawKey: string, limit: number, windowMs: number): Promise<Decision> {
  const key = boundedKey(rawKey);
  const boundary = new Date(Date.now() - windowMs);

  await execute(
    `INSERT INTO rate_limits (rate_key, window_start, hits)
     VALUES (?, UTC_TIMESTAMP(3), 1)
     ON DUPLICATE KEY UPDATE
       hits = IF(window_start <= ?, 1, hits + 1),
       window_start = IF(window_start <= ?, UTC_TIMESTAMP(3), window_start)`,
    [key, boundary, boundary],
  );

  const rows = await query<RateLimitRow[]>(
    "SELECT hits, window_start FROM rate_limits WHERE rate_key = ? LIMIT 1",
    [key],
  );

  const hits = Number(rows[0]?.hits ?? 1);
  const startedAt = rows[0]?.window_start ? new Date(rows[0].window_start).getTime() : Date.now();
  const retryAfter = Math.max(1, Math.ceil((startedAt + windowMs - Date.now()) / 1000));

  requestsSinceCleanup += 1;
  if (requestsSinceCleanup >= 1000) {
    requestsSinceCleanup = 0;
    // Les clés expirées depuis plus d'un jour ne servent plus à rien.
    await execute(
      "DELETE FROM rate_limits WHERE window_start < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 DAY)",
    );
  }

  return {
    allowed: hits <= limit,
    remaining: Math.max(0, limit - hits),
    retryAfter,
  };
}

export function rateLimit(options: RateLimitOptions): RequestHandler {
  return (req, res, next) => {
    void (async () => {
      const decision = await consume(options.key(req, res), options.limit, options.windowMs);

      res.setHeader("X-RateLimit-Remaining", String(decision.remaining));

      if (!decision.allowed) {
        throw new AppError(
          429,
          "RATE_LIMITED",
          options.message ?? "Trop de requêtes. Réessayez plus tard.",
          decision.retryAfter,
        );
      }

      next();
    })().catch(next);
  };
}

export const authenticatedRateLimit = rateLimit({
  limit: 120,
  windowMs: 60 * 1000,
  key: (_req, res) => {
    const auth = res.locals.auth as AuthContext | undefined;
    return `user:${auth?.userId ?? "anonymous"}`;
  },
});

/** Vide les compteurs. Utilisé par les tests et par une remise à zéro manuelle. */
export async function resetRateLimits(): Promise<void> {
  await execute("DELETE FROM rate_limits");
}
