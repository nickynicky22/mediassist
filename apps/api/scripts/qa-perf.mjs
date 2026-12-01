/**
 * QA phase 4 — performance, charge et stress sur une API déjà démarrée.
 *
 * Usage :
 *   QA_BASE=http://127.0.0.1:3100/api/v1 \
 *   QA_EMAIL=... QA_PASSWORD=... \
 *   QA_EMAIL2=... QA_PASSWORD2=... QA_EMAIL3=... QA_PASSWORD3=... \
 *   node scripts/qa-perf.mjs
 *
 * Aucune dépendance : Node 22+ (fetch natif). Le script n'écrit rien en base
 * au-delà des questions réellement envoyées à /chat.
 */
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

const BASE = (process.env.QA_BASE ?? "http://127.0.0.1:3100/api/v1").replace(/\/+$/, "");
const ACCOUNTS = [
  { email: process.env.QA_EMAIL, password: process.env.QA_PASSWORD },
  { email: process.env.QA_EMAIL2, password: process.env.QA_PASSWORD2 },
  { email: process.env.QA_EMAIL3, password: process.env.QA_PASSWORD3 },
].filter((account) => account.email && account.password);

const CHAT_SAMPLES = Number(process.env.QA_CHAT_SAMPLES ?? 20);
const LATENCY_SAMPLES = Number(process.env.QA_LATENCY_SAMPLES ?? 30);
const OUT = resolve(process.env.QA_OUT ?? "../../qa/phase4/perf-results.json");

function percentile(values, p) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return Number(sorted[index].toFixed(1));
}

function summary(values) {
  return {
    n: values.length,
    min: Number(Math.min(...values).toFixed(1)),
    p50: percentile(values, 50),
    p95: percentile(values, 95),
    p99: percentile(values, 99),
    max: Number(Math.max(...values).toFixed(1)),
    mean: Number((values.reduce((total, value) => total + value, 0) / values.length).toFixed(1)),
  };
}

async function timed(fn) {
  const startedAt = performance.now();
  try {
    const response = await fn();
    return { ms: performance.now() - startedAt, status: response.status, response };
  } catch (error) {
    return { ms: performance.now() - startedAt, status: 0, error: String(error) };
  }
}

async function login(email, password) {
  const response = await fetch(`${BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!response.ok) throw new Error(`Connexion impossible (${response.status}) pour ${email}`);
  const body = await response.json();
  return body.access_token;
}

async function measureLatency(token) {
  const samples = { health: [], profile: [], history: [], chat: [] };
  const statuses = { health: [], profile: [], history: [], chat: [] };

  for (let index = 0; index < LATENCY_SAMPLES; index += 1) {
    const health = await timed(() => fetch(`${BASE}/health`));
    samples.health.push(health.ms);
    statuses.health.push(health.status);

    const profile = await timed(() =>
      fetch(`${BASE}/profile`, { headers: { Authorization: `Bearer ${token}` } }),
    );
    samples.profile.push(profile.ms);
    statuses.profile.push(profile.status);

    const history = await timed(() =>
      fetch(`${BASE}/chat/history?limit=20`, { headers: { Authorization: `Bearer ${token}` } }),
    );
    samples.history.push(history.ms);
    statuses.history.push(history.status);
  }

  for (let index = 0; index < CHAT_SAMPLES; index += 1) {
    const chat = await timed(() =>
      fetch(`${BASE}/chat`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          client_message_id: randomUUID(),
          message: "Quels sont les symptômes du paludisme ?",
        }),
      }),
    );
    samples.chat.push(chat.ms);
    statuses.chat.push(chat.status);
  }

  return {
    latencies: Object.fromEntries(
      Object.entries(samples).map(([key, values]) => [key, summary(values)]),
    ),
    statuses,
  };
}

async function runLoad(tokens, totalRequests, concurrency) {
  const durations = [];
  const codes = {};
  let started = 0;
  let finished = 0;
  const beganAt = performance.now();

  async function worker() {
    while (true) {
      const index = started;
      started += 1;
      if (index >= totalRequests) return;
      const token = tokens[index % tokens.length];
      const result = await timed(() =>
        fetch(`${BASE}/chat/history?limit=20`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      );
      durations.push(result.ms);
      codes[result.status] = (codes[result.status] ?? 0) + 1;
      finished += 1;
    }
  }

  await Promise.all(Array.from({ length: concurrency }, worker));
  const elapsedSeconds = (performance.now() - beganAt) / 1000;

  return {
    requests: finished,
    concurrency,
    durationSeconds: Number(elapsedSeconds.toFixed(2)),
    throughputPerSecond: Number((finished / elapsedSeconds).toFixed(1)),
    statuses: codes,
    errorRate: Number(
      (((codes[0] ?? 0) + (codes[500] ?? 0) + (codes[502] ?? 0) + (codes[503] ?? 0)) /
        Math.max(1, finished)) *
        100,
    ).toFixed(2),
    latency: summary(durations),
  };
}

async function runStress(totalRequests) {
  const steps = [];
  for (const concurrency of [5, 10, 25, 50, 100]) {
    const durations = [];
    const codes = {};
    let started = 0;
    const beganAt = performance.now();

    async function worker() {
      while (true) {
        const index = started;
        started += 1;
        if (index >= totalRequests) return;
        const result = await timed(() => fetch(`${BASE}/health`));
        durations.push(result.ms);
        codes[result.status] = (codes[result.status] ?? 0) + 1;
      }
    }

    await Promise.all(Array.from({ length: concurrency }, worker));
    const elapsedSeconds = (performance.now() - beganAt) / 1000;
    steps.push({
      concurrency,
      requests: totalRequests,
      durationSeconds: Number(elapsedSeconds.toFixed(2)),
      throughputPerSecond: Number((totalRequests / elapsedSeconds).toFixed(1)),
      statuses: codes,
      errorRate: Number(
        (((codes[0] ?? 0) + (codes[500] ?? 0)) / totalRequests) * 100,
      ).toFixed(2),
      latency: summary(durations),
    });
  }
  return steps;
}

async function main() {
  if (ACCOUNTS.length === 0) throw new Error("Renseigner QA_EMAIL / QA_PASSWORD.");

  const tokens = [];
  for (const account of ACCOUNTS) {
    tokens.push(await login(account.email, account.password));
  }

  // Échauffement
  await fetch(`${BASE}/health`);
  await fetch(`${BASE}/profile`, { headers: { Authorization: `Bearer ${tokens[0]}` } });

  const latency = await measureLatency(tokens[0]);
  const load = await runLoad(tokens, 120, 9);
  const stress = await runStress(100);

  const report = {
    generated_at: new Date().toISOString(),
    target: BASE,
    accounts: ACCOUNTS.length,
    latency,
    load,
    stress,
  };

  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  console.log(JSON.stringify(report, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
