import type { NextFunction, Request, Response } from "express";

type Labels = Record<string, string>;

interface Timing {
  count: number;
  sumMs: number;
}

const counters = new Map<string, number>();
const timings = new Map<string, Timing>();
const startedAt = Date.now();

function labelKey(labels?: Labels): string {
  if (!labels) return "";
  return Object.keys(labels)
    .sort()
    .map((name) => `${name}="${String(labels[name]).replace(/["\\]/g, "")}"`)
    .join(",");
}

export function increment(name: string, labels?: Labels, value = 1): void {
  const key = `${name}{${labelKey(labels)}}`;
  counters.set(key, (counters.get(key) ?? 0) + value);
}

export function observeDuration(name: string, labels: Labels | undefined, ms: number): void {
  const key = `${name}{${labelKey(labels)}}`;
  const current = timings.get(key) ?? { count: 0, sumMs: 0 };
  current.count += 1;
  current.sumMs += ms;
  timings.set(key, current);
}

/**
 * Réduit la cardinalité : les identifiants de conversation ne doivent pas
 * devenir des séries de métriques distinctes.
 */
export function routeLabel(req: Request): string {
  const path = req.route?.path;
  if (typeof path === "string") return `${req.baseUrl ?? ""}${path}` || "/";
  return "unmatched";
}

export function metricsMiddleware(req: Request, res: Response, next: NextFunction): void {
  const started = process.hrtime.bigint();

  res.on("finish", () => {
    const ms = Number(process.hrtime.bigint() - started) / 1_000_000;
    const labels = {
      method: req.method,
      route: routeLabel(req),
      status: String(res.statusCode),
    };
    increment("mediassist_http_requests_total", labels);
    observeDuration("mediassist_http_request_duration_ms", labels, ms);
  });

  next();
}

function format(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(3);
}

/** Rendu au format texte Prometheus 0.0.4, sans dépendance. */
export function renderMetrics(): string {
  const lines: string[] = [];

  lines.push("# HELP mediassist_up 1 tant que le processus répond.");
  lines.push("# TYPE mediassist_up gauge");
  lines.push("mediassist_up 1");

  lines.push("# HELP mediassist_uptime_seconds Durée depuis le démarrage du processus.");
  lines.push("# TYPE mediassist_uptime_seconds gauge");
  lines.push(`mediassist_uptime_seconds ${Math.floor((Date.now() - startedAt) / 1000)}`);

  const memory = process.memoryUsage();
  lines.push("# HELP mediassist_memory_bytes Mémoire résidente du processus.");
  lines.push("# TYPE mediassist_memory_bytes gauge");
  lines.push(`mediassist_memory_bytes{kind="rss"} ${memory.rss}`);
  lines.push(`mediassist_memory_bytes{kind="heap_used"} ${memory.heapUsed}`);

  lines.push("# HELP mediassist_http_requests_total Requêtes HTTP terminées.");
  lines.push("# TYPE mediassist_http_requests_total counter");
  for (const [key, value] of counters) {
    lines.push(`mediassist_http_requests_total${key} ${format(value)}`);
  }

  lines.push("# HELP mediassist_http_request_duration_ms Durée des requêtes HTTP.");
  lines.push("# TYPE mediassist_http_request_duration_ms summary");
  for (const [key, value] of timings) {
    lines.push(`mediassist_http_request_duration_ms_sum${key} ${format(value.sumMs)}`);
    lines.push(`mediassist_http_request_duration_ms_count${key} ${value.count}`);
  }

  return `${lines.join("\n")}\n`;
}
