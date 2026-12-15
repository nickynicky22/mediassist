import { randomUUID } from "node:crypto";
import request from "supertest";
import type { RowDataPacket } from "mysql2/promise";
import { createApp } from "../src/app";
import { closeDatabase, execute, query } from "../src/lib/db";
import { resetRateLimits } from "../src/middleware/rate-limit";
import { bearer, resetDatabase } from "./helpers";

const app = createApp();

beforeEach(async () => {
  await resetDatabase();
  await resetRateLimits();
});

afterAll(async () => {
  await closeDatabase();
});

async function startDemo() {
  const response = await request(app).post("/api/v1/demo/session");
  expect(response.status).toBe(201);
  return response.body as {
    access_token: string;
    expires_in: number;
    user: {
      id: string;
      username: string;
      email: string;
      role: string;
      status: string;
      demo: boolean;
      email_verified_at: string | null;
    };
  };
}

describe("mode démonstration", () => {
  it("ouvre une session sans compte avec des conversations fictives et l'historique", async () => {
    const session = await startDemo();

    expect(session.expires_in).toBe(1800);
    expect(session.user.demo).toBe(true);
    expect(session.user.role).toBe("patient");
    expect(session.user.email).toMatch(/^demo\+.+@demo\.invalid$/);
    expect(session.user.email_verified_at).toEqual(expect.any(String));

    const claims = JSON.parse(
      Buffer.from(session.access_token.split(".")[1] ?? "", "base64url").toString("utf8"),
    ) as { demo?: boolean; dsid?: string; role?: string };
    expect(claims.demo).toBe(true);
    expect(claims.dsid).toEqual(expect.any(String));
    expect(claims.role).toBe("patient");

    const me = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", bearer(session.access_token));
    expect(me.status).toBe(200);
    expect(me.body.demo).toBe(true);

    const consents = await request(app)
      .get("/api/v1/consents")
      .set("Authorization", bearer(session.access_token));
    expect(consents.status).toBe(200);
    for (const consent of consents.body as Array<{
      accepted_version: string | null;
      current_version: string;
    }>) {
      expect(consent.accepted_version).toBe(consent.current_version);
    }

    const history = await request(app)
      .get("/api/v1/chat/history?limit=50")
      .set("Authorization", bearer(session.access_token));
    expect(history.status).toBe(200);
    expect(history.body.items).toHaveLength(2);
    expect(history.body.items[0].message_count).toBe(2);

    const conversation = await request(app)
      .get(`/api/v1/chat/${history.body.items[0].id}`)
      .set("Authorization", bearer(session.access_token));
    expect(conversation.status).toBe(200);
    expect(conversation.body.messages).toHaveLength(2);
    expect(conversation.body.messages[0].role).toBe("user");
    expect(conversation.body.messages[1].role).toBe("assistant");
  });

  it("permet de poser une question, de relire l'historique et de supprimer une conversation", async () => {
    const session = await startDemo();

    const chat = await request(app)
      .post("/api/v1/chat")
      .set("Authorization", bearer(session.access_token))
      .send({
        client_message_id: randomUUID(),
        message: "Quels sont les symptômes du paludisme ?",
      });
    expect(chat.status).toBe(200);
    expect(chat.body.conversation_id).toEqual(expect.any(String));
    expect(chat.body.assistant_message.content.length).toBeGreaterThan(20);
    expect(chat.body.usage.questions_remaining_today).toBe(19);

    const conversationId = chat.body.conversation_id as string;
    const reloaded = await request(app)
      .get(`/api/v1/chat/${conversationId}`)
      .set("Authorization", bearer(session.access_token));
    expect(reloaded.status).toBe(200);
    expect(reloaded.body.messages.length).toBe(2);

    const history = await request(app)
      .get("/api/v1/chat/history?limit=50")
      .set("Authorization", bearer(session.access_token));
    expect(history.status).toBe(200);
    expect(history.body.items).toHaveLength(3);

    const removed = await request(app)
      .delete(`/api/v1/chat/${conversationId}`)
      .set("Authorization", bearer(session.access_token));
    expect(removed.status).toBe(204);

    const after = await request(app)
      .get("/api/v1/chat/history?limit=50")
      .set("Authorization", bearer(session.access_token));
    expect(after.body.items).toHaveLength(2);
  });

  it("bloque côté serveur le profil, la MFA, l'administration et la déconnexion classique", async () => {
    const session = await startDemo();
    const auth = bearer(session.access_token);

    for (const response of [
      await request(app).put("/api/v1/profile").set("Authorization", auth).send({
        username: "Modifié",
      }),
      await request(app)
        .delete("/api/v1/profile")
        .set("Authorization", auth)
        .send({ password: "x", confirmation: "SUPPRIMER" }),
      await request(app).get("/api/v1/profile/export").set("Authorization", auth),
      await request(app).post("/api/v1/auth/mfa/setup").set("Authorization", auth),
      await request(app)
        .post("/api/v1/auth/mfa/enable")
        .set("Authorization", auth)
        .send({ code: "123456" }),
      await request(app)
        .post("/api/v1/auth/mfa/disable")
        .set("Authorization", auth)
        .send({ code: "123456" }),
      await request(app).get("/api/v1/admin/users").set("Authorization", auth),
      await request(app).post("/api/v1/auth/logout").set("Authorization", auth),
    ]) {
      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe("DEMO_FORBIDDEN");
    }

    const profile = await request(app).get("/api/v1/profile").set("Authorization", auth);
    expect(profile.status).toBe(200);

    // Un compte normal ne peut pas utiliser la sortie de démonstration.
    const normal = await request(app).post("/api/v1/auth/register").send({
      username: "Normal",
      email: "normal-demo-end@example.test",
      password: "Test-password-2026",
    });
    expect(normal.status).toBe(201);
    const notDemo = await request(app)
      .post("/api/v1/demo/end")
      .set("Authorization", bearer(normal.body.access_token));
    expect(notDemo.status).toBe(403);
    expect(notDemo.body.error.code).toBe("DEMO_FORBIDDEN");
  });

  it("isole les sessions entre visiteurs", async () => {
    const first = await startDemo();
    const second = await startDemo();

    expect(first.user.id).not.toBe(second.user.id);

    const history = await request(app)
      .get("/api/v1/chat/history")
      .set("Authorization", bearer(first.access_token));
    const foreignConversationId = history.body.items[0].id as string;

    const attempt = await request(app)
      .get(`/api/v1/chat/${foreignConversationId}`)
      .set("Authorization", bearer(second.access_token));
    expect(attempt.status).toBe(404);
  });

  it("refuse la session dès qu'elle est expirée", async () => {
    const session = await startDemo();

    await execute(
      "UPDATE demo_sessions SET expires_at = DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 MINUTE) WHERE user_id = ?",
      [session.user.id],
    );

    for (const response of [
      await request(app)
        .get("/api/v1/chat/history")
        .set("Authorization", bearer(session.access_token)),
      await request(app).get("/api/v1/auth/me").set("Authorization", bearer(session.access_token)),
      await request(app).post("/api/v1/chat").set("Authorization", bearer(session.access_token)).send({
        client_message_id: randomUUID(),
        message: "Bonjour",
      }),
    ]) {
      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe("DEMO_EXPIRED");
    }
  });

  it("révoque la session et supprime le compte jetable et ses données à la sortie", async () => {
    const session = await startDemo();
    const userId = session.user.id;

    const ended = await request(app)
      .post("/api/v1/demo/end")
      .set("Authorization", bearer(session.access_token));
    expect(ended.status).toBe(204);

    const after = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", bearer(session.access_token));
    expect(after.status).toBe(401);
    expect(after.body.error.code).toBe("DEMO_EXPIRED");

    const users = await query<(RowDataPacket & { total: number })[]>(
      "SELECT COUNT(*) AS total FROM users WHERE id = ?",
      [userId],
    );
    expect(Number(users[0]?.total)).toBe(0);

    const conversations = await query<(RowDataPacket & { total: number })[]>(
      "SELECT COUNT(*) AS total FROM conversations WHERE user_id = ?",
      [userId],
    );
    expect(Number(conversations[0]?.total)).toBe(0);

    const sessions = await query<(RowDataPacket & { total: number })[]>(
      "SELECT COUNT(*) AS total FROM demo_sessions WHERE user_id = ?",
      [userId],
    );
    expect(Number(sessions[0]?.total)).toBe(0);
  });
});
