import { timingSafeEqual } from "node:crypto";
import { Router } from "express";
import { env } from "../config/env";
import { renderMetrics } from "../lib/metrics";

export const metricsRouter = Router();

function sameToken(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * Endpoint de scrape Prometheus. Il n'est exposé que si METRICS_TOKEN est
 * défini : sans jeton, la route répond 404 comme si elle n'existait pas.
 */
metricsRouter.get("/", (req, res) => {
  const expected = env.METRICS_TOKEN;
  const header = req.header("authorization") ?? "";
  const provided = header.replace(/^Bearer\s+/i, "").trim();

  if (!expected || !provided || !sameToken(provided, expected)) {
    res.status(404).end();
    return;
  }

  res.type("text/plain; version=0.0.4").send(renderMetrics());
});
