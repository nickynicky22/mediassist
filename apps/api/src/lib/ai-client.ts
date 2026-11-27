import { env } from "../config/env";

/**
 * Vérifie la disponibilité du service Python.
 * Le service est interne : il n'est jamais exposé publiquement.
 */
export async function checkAiService(): Promise<"ok" | "degraded"> {
  try {
    const response = await fetch(`${env.AI_SERVICE_URL}/health`, {
      signal: AbortSignal.timeout(1200),
    });
    return response.ok ? "ok" : "degraded";
  } catch {
    return "degraded";
  }
}
