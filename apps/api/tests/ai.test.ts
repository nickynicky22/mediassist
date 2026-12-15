import { randomUUID } from "node:crypto";
import type { RowDataPacket } from "mysql2/promise";
import request from "supertest";
import { vi } from "vitest";
import { createApp } from "../src/app";
import { closeDatabase, execute, query } from "../src/lib/db";
import { resetRateLimits } from "../src/middleware/rate-limit";
import { bearer, countRows, registerWithConsent, resetDatabase } from "./helpers";

const app = createApp();

beforeEach(async () => {
  await resetDatabase();
  await resetRateLimits();
  await execute("UPDATE app_config SET config_value = ? WHERE config_key = 'ai_mode'", [
    JSON.stringify("real"),
  ]);
});

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(async () => {
  await closeDatabase();
});

async function insertSource(status: "approved" | "draft"): Promise<string> {
  const result = await execute(
    `INSERT INTO sources (title, publisher, url, category, language, validation_status)
     VALUES (?, ?, ?, 'test', 'fr', ?)`,
    ["Fiche de test", "Organisation de test", "https://exemple.test/fiche", status],
  );
  return String(result.insertId);
}

function successPayload(sourceId: string) {
  return {
    status: "success",
    answer: {
      summary: "Le paludisme est une maladie transmise par des moustiques.",
      sections: [
        {
          title: "Explication",
          content:
            "La fievre et les frissons sont des signes possibles. Consultez un professionnel de sante.",
        },
      ],
      sources: [{ source_id: Number(sourceId), citation_label: "S1" }],
    },
    urgency: "information",
    safety: { flags: [], output_blocked: false },
    usage: { model: "provider/model-x", tokens_in: 120, tokens_out: 40, latency_ms: 900 },
    prompt_version: "1.0.0",
  };
}

function mockFetch(payload: unknown) {
  return vi.spyOn(globalThis, "fetch").mockResolvedValue({
    ok: true,
    json: async () => payload,
  } as unknown as Response);
}

async function sendChat(accessToken: string) {
  return request(app)
    .post("/api/v1/chat")
    .set("Authorization", bearer(accessToken))
    .send({
      client_message_id: randomUUID(),
      message: "Quels sont les symptomes du paludisme ?",
    });
}

describe("mode IA réel", () => {
  it("persiste la réponse, les sources vérifiées et la consommation", async () => {
    const session = await registerWithConsent(app);
    const sourceId = await insertSource("approved");
    const fetchMock = mockFetch(successPayload(sourceId));

    const response = await sendChat(session.access_token);

    expect(response.status).toBe(200);
    expect(response.body.ai_called).toBe(true);
    expect(response.body.assistant_message.summary).toContain("paludisme");
    expect(response.body.sources).toEqual([
      {
        label: "S1",
        title: "Fiche de test",
        publisher: "Organisation de test",
        url: "https://exemple.test/fiche",
      },
    ]);
    expect(await countRows("message_sources")).toBe(1);

    const rows = await query<
      (RowDataPacket & { model: string; tokens_in: number; prompt_version: string; status: string })[]
    >(
      "SELECT model, tokens_in, prompt_version, status FROM messages WHERE role = 'assistant' LIMIT 1",
    );
    expect(rows[0]?.model).toBe("provider/model-x");
    expect(rows[0]?.tokens_in).toBe(120);
    expect(rows[0]?.prompt_version).toBe("1.0.0");
    expect(rows[0]?.status).toBe("ok");

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(String(url)).toContain("/internal/v1/answer");
    expect((init as RequestInit).headers).toMatchObject({
      "X-Internal-Token": "test-internal-token",
    });
    const sent = JSON.parse(String((init as RequestInit).body)) as {
      user_pseudo_id: string;
      pre_safety: { urgency: string };
    };
    expect(sent.user_pseudo_id).toMatch(/^u_[a-f0-9]{12}$/);
    expect(sent.pre_safety.urgency).toBe("information");
  });

  it("refuse une source non approuvée et bascule sur le repli local", async () => {
    const session = await registerWithConsent(app);
    const sourceId = await insertSource("draft");
    mockFetch(successPayload(sourceId));

    const response = await sendChat(session.access_token);

    expect(response.status).toBe(200);
    expect(response.body.ai_called).toBe(false);
    expect(response.body.sources).toEqual([]);
    expect(response.body.assistant_message.summary).toBe("Information générale");
    expect(await countRows("message_sources")).toBe(0);
  });

  it("bascule sur le repli local si le service IA est injoignable", async () => {
    const session = await registerWithConsent(app);
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("ECONNREFUSED"));

    const response = await sendChat(session.access_token);

    expect(response.status).toBe(200);
    expect(response.body.ai_called).toBe(false);
    expect(response.body.assistant_message.summary).toBe("Information générale");
    expect(response.body.assistant_message.content).toContain("ne remplace pas une consultation");

    const rows = await query<(RowDataPacket & { model: string })[]>(
      "SELECT model FROM messages WHERE role = 'assistant' LIMIT 1",
    );
    expect(rows[0]?.model).toBe("fallback");
  });

  it("n'affiche jamais une réponse bloquée par les garde-fous", async () => {
    const session = await registerWithConsent(app);
    const sourceId = await insertSource("approved");
    mockFetch({
      status: "blocked",
      answer: {
        summary: "Information générale",
        sections: [{ title: "À retenir", content: "Consultez un professionnel de santé." }],
        sources: [],
      },
      urgency: "information",
      safety: { flags: ["posology"], output_blocked: true },
      usage: { model: "provider/model-x", tokens_in: 100, tokens_out: 20, latency_ms: 800 },
      prompt_version: "1.0.0",
    });

    const response = await sendChat(session.access_token);

    expect(response.status).toBe(200);
    expect(response.body.ai_called).toBe(false);
    expect(response.body.sources).toEqual([]);
    expect(await countRows("message_sources")).toBe(0);
    expect(sourceId).toEqual(expect.any(String));

    const rows = await query<(RowDataPacket & { status: string; safety_flags: unknown })[]>(
      "SELECT status, safety_flags FROM messages WHERE role = 'assistant' LIMIT 1",
    );
    expect(rows[0]?.status).toBe("blocked");
  });
});
