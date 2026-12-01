import { randomUUID } from "node:crypto";
import request from "supertest";
import type { RowDataPacket } from "mysql2/promise";
import { createApp } from "../src/app";
import { closeDatabase, execute, query } from "../src/lib/db";
import { resetRateLimits } from "../src/middleware/rate-limit";
import {
  bearer,
  countRows,
  registerUser,
  registerWithConsent,
  resetDatabase,
} from "./helpers";

const app = createApp();

beforeEach(async () => {
  await resetDatabase();
  await resetRateLimits();
});

afterAll(async () => {
  await closeDatabase();
});

async function sendChat(accessToken: string, body: Record<string, unknown>) {
  return request(app)
    .post("/api/v1/chat")
    .set("Authorization", bearer(accessToken))
    .send(body);
}

describe("POST /chat", () => {
  it("exige l'acceptation de l'avertissement médical", async () => {
    const session = await registerUser(app);

    const response = await sendChat(session.access_token, {
      client_message_id: randomUUID(),
      message: "Quels sont les symptômes du paludisme ?",
    });

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe("FORBIDDEN");
    expect(await countRows("messages")).toBe(0);
  });

  it("crée la conversation, persiste deux messages et reste idempotent", async () => {
    const session = await registerWithConsent(app);
    const payload = {
      client_message_id: randomUUID(),
      message: "Quels sont les symptômes du paludisme ?",
    };

    const first = await sendChat(session.access_token, payload);
    expect(first.status).toBe(200);
    expect(first.body.conversation_id).toEqual(expect.any(String));
    expect(first.body.assistant_message.role).toBe("assistant");
    expect(first.body.assistant_message.summary).toEqual(expect.any(String));
    expect(first.body.urgency).toBe("information");
    expect(first.body.ai_called).toBe(false);
    expect(first.body.usage.questions_remaining_today).toBe(19);
    expect(first.body.medical_disclaimer.version).toEqual(expect.any(String));

    const conversationId = first.body.conversation_id as string;
    const retry = await sendChat(session.access_token, {
      ...payload,
      conversation_id: conversationId,
    });

    expect(retry.status).toBe(200);
    expect(retry.body.assistant_message.id).toBe(first.body.assistant_message.id);
    expect(retry.body.usage.questions_remaining_today).toBe(19);
    expect(await countRows("messages")).toBe(2);
    expect(await countRows("usage_limits")).toBe(1);

    const history = await request(app)
      .get("/api/v1/chat/history")
      .set("Authorization", bearer(session.access_token));
    expect(history.status).toBe(200);
    expect(history.body.items).toHaveLength(1);
    expect(history.body.items[0].message_count).toBe(2);

    const conversation = await request(app)
      .get(`/api/v1/chat/${conversationId}`)
      .set("Authorization", bearer(session.access_token));
    expect(conversation.status).toBe(200);
    expect(conversation.body.messages).toHaveLength(2);

    const other = await registerUser(app, { email: "autre@example.test" });
    const cross = await request(app)
      .get(`/api/v1/chat/${conversationId}`)
      .set("Authorization", bearer(other.access_token));
    expect(cross.status).toBe(404);

    const deletion = await request(app)
      .delete(`/api/v1/chat/${conversationId}`)
      .set("Authorization", bearer(session.access_token));
    expect(deletion.status).toBe(204);
    expect(await countRows("conversations")).toBe(0);

    const afterDeletion = await request(app)
      .get(`/api/v1/chat/${conversationId}`)
      .set("Authorization", bearer(session.access_token));
    expect(afterDeletion.status).toBe(404);
  });

  it("détecte une urgence sans appeler le modèle et sans consommer le quota", async () => {
    const session = await registerWithConsent(app);

    const response = await sendChat(session.access_token, {
      client_message_id: randomUUID(),
      message: "J'ai une douleur forte dans la poitrine qui part dans le bras",
    });

    expect(response.status).toBe(200);
    expect(response.body.urgency).toBe("emergency");
    expect(response.body.ai_called).toBe(false);
    expect(response.body.usage.questions_remaining_today).toBe(20);
    expect(response.body.assistant_message.summary).toContain("graves");
    expect(await countRows("emergency_events")).toBe(1);
    expect(await countRows("usage_limits")).toBe(0);
  });

  it("refuse la question au-delà du quota quotidien", async () => {
    const session = await registerWithConsent(app);
    await execute(
      "INSERT INTO usage_limits (user_id, period_date, request_count) VALUES (?, UTC_DATE(), 20)",
      [session.user.id],
    );

    const response = await sendChat(session.access_token, {
      client_message_id: randomUUID(),
      message: "Quels sont les symptômes du paludisme ?",
    });

    expect(response.status).toBe(429);
    expect(response.body.error.code).toBe("QUOTA_EXCEEDED");
    expect(Number(response.headers["retry-after"])).toBeGreaterThan(0);
  });

  it("valide la longueur du message", async () => {
    const session = await registerWithConsent(app);

    const response = await sendChat(session.access_token, {
      client_message_id: randomUUID(),
      message: "a",
    });

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("renvoie 503 quand l'interrupteur IA est désactivé", async () => {
    const session = await registerWithConsent(app);
    await execute("UPDATE app_config SET config_value = 'false' WHERE config_key = 'ai_enabled'");

    const response = await sendChat(session.access_token, {
      client_message_id: randomUUID(),
      message: "Quels sont les symptômes du paludisme ?",
    });

    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe("AI_UNAVAILABLE");
  });
});

describe("feedback", () => {
  it("enregistre un avis unique et le remplace au second envoi", async () => {
    const session = await registerWithConsent(app);
    const chat = await sendChat(session.access_token, {
      client_message_id: randomUUID(),
      message: "Quels sont les symptômes du paludisme ?",
    });
    const conversationId = chat.body.conversation_id as string;
    const messageId = chat.body.assistant_message.id as string;

    const first = await request(app)
      .post(`/api/v1/chat/${conversationId}/feedback`)
      .set("Authorization", bearer(session.access_token))
      .send({ message_id: messageId, rating: "helpful" });
    expect(first.status).toBe(200);
    expect(await countRows("feedback")).toBe(1);

    const second = await request(app)
      .post(`/api/v1/chat/${conversationId}/feedback`)
      .set("Authorization", bearer(session.access_token))
      .send({ message_id: messageId, rating: "not_helpful", comment: "À revoir" });
    expect(second.status).toBe(200);
    expect(await countRows("feedback")).toBe(1);

    const rows = await query<(RowDataPacket & { rating: string })[]>(
      "SELECT rating FROM feedback LIMIT 1",
    );
    expect(rows[0]?.rating).toBe("not_helpful");
  });
});

describe("administration", () => {
  it("refuse un patient puis autorise un administrateur", async () => {
    const session = await registerWithConsent(app);

    const forbidden = await request(app)
      .get("/api/v1/admin/users")
      .set("Authorization", bearer(session.access_token));
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error.code).toBe("FORBIDDEN");

    await execute("UPDATE users SET role = 'admin' WHERE id = ?", [session.user.id]);

    const allowed = await request(app)
      .get("/api/v1/admin/users")
      .set("Authorization", bearer(session.access_token));
    expect(allowed.status).toBe(200);
    expect(allowed.body).toHaveLength(1);
    expect(allowed.body[0].email).toBe(session.email);
  });
});
