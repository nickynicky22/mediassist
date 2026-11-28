import type { Request, RequestHandler, Response } from "express";
import { AppError } from "../errors";
import type { AuthContext } from "../types";

interface Bucket {
  count: number;
  resetAt: number;
}

export interface RateLimitOptions {
  limit: number;
  windowMs: number;
  key: (req: Request, res: Response) => string;
  message?: string;
}

const buckets = new Map<string, Bucket>();

function purgeExpired(now: number): void {
  if (buckets.size < 5000) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

export function rateLimit(options: RateLimitOptions): RequestHandler {
  return (req, res, next) => {
    const now = Date.now();
    purgeExpired(now);

    const key = options.key(req, res);
    const bucket = buckets.get(key);

    if (!bucket || bucket.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + options.windowMs });
      res.setHeader("X-RateLimit-Remaining", String(Math.max(0, options.limit - 1)));
      next();
      return;
    }

    if (bucket.count >= options.limit) {
      const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      res.setHeader("X-RateLimit-Remaining", "0");
      next(
        new AppError(
          429,
          "RATE_LIMITED",
          options.message ?? "Trop de requêtes. Réessayez plus tard.",
          retryAfter,
        ),
      );
      return;
    }

    bucket.count += 1;
    res.setHeader("X-RateLimit-Remaining", String(Math.max(0, options.limit - bucket.count)));
    next();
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

export function resetRateLimits(): void {
  buckets.clear();
}
