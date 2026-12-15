import { randomUUID } from "node:crypto";
import request from "supertest";
import type { RowDataPacket } from "mysql2/promise";
import { createApp } from "../src/app";
import { closeDatabase, execute, query } from "../src/lib/db";
import { resetRateLimits } from "../src/middleware/rate-limit";
import {
  QUICK_DEMO_EMAIL,
  QUICK_DEMO_USERNAME,
  resetQuickDemoTemplate,
} from "../src/services/demo-service";
import { bearer, resetDatabase } from "./helpers";

const app = createApp();

beforeEach(async () => {
  await resetDatabase();
  await resetRateLimits();
});

afterAll(async () => {
  await closeDatabase();
});

interface DemoSessionBody {
  access_token: string;
  expires_in: number;
  user: {
    id: string;
    username: string;
    email: string;
    role: string;
    status: string;
    demo: boolean;
    demo_mode: "free" | "quick" | null;
    email_verified_at: string | null;
  };
}

async function startDemo(): Promise<DemoSessionBody> {
  const response = await request(app).post("/api/v1/demo/session");
  expect(response.status).toBe(201);
  return response.body as DemoSessionBody;
}

async function startQuickDemo(): Promise<DemoSessionBody> {
  const response = await request(app).post("/api/v1/demo/quick");
  expect(response.status).toBe(201);
  return response.body as DemoSessionBody;
}

function claimsOf(token: string): { demo?: boolean; dmode?: string; dsid?: string; role?: string } {
  return JSON.parse(
    Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8"),
  ) as { demo?: boolean; dmode?: string; dsid?: string; role?: string };
}

async function countFor(table: string, userId: string): Promise<number> {
  const rows = await query<(RowDataPacket & { total: number })[]>(
    `SELECT COUNT(*) AS total FROM \`${table}\` WHERE ${table === "users" ? "id" : "user_id"} = ?`,
    [userId],
  );
  return Number(rows[0]?.total ?? 0);
}

describe("mode démo libre (sans compte)", () => {
  it("ouvre une session sans compte avec des conversations fictives et l'historique", async () => {
    const session = await startDemo();

    expect(session.expires_in).toBe(1800);
    expect(session.user.demo).toBe(true);
    expect(session.user.demo_mode).toBe("free");
    expect(session.user.role).toBe("patient");
    expect(session.user.email).toMatch(/^demo\+.+@demo\.invalid$/);
    expect(session.user.email_verified_at).toEqual(expect.any(String));

    const claims = claimsOf(session.access_token);
    expect(claims.demo).toBe(true);
    expect(claims.dmode).toBe("free");
    expect(claims.dsid).toEqual(expect.any(String));
    expect(claims.role).toBe("patient");

    const me = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", bearer(session.access_token));
    expect(me.status).toBe(200);
    expect(me.body.demo).toBe(true);
    expect(me.body.demo_mode).toBe("free");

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
});

describe("mode compte de démonstration (accès rapide)", () => {
  it("crée une copie isolée du compte modèle préconfiguré, sans mot de passe", async () => {
    const session = await startQuickDemo();

    expect(session.expires_in).toBe(1800);
    expect(session.user.demo).toBe(true);
    expect(session.user.demo_mode).toBe("quick");
    expect(session.user.username).toBe(QUICK_DEMO_USERNAME);
    expect(session.user.role).toBe("patient");
    expect(session.user.email).toMatch(/^demo\+quick.+@demo\.invalid$/);
    expect(session.user.email_verified_at).toEqual(expect.any(String));

    const claims = claimsOf(session.access_token);
    expect(claims.demo).toBe(true);
    expect(claims.dmode).toBe("quick");
    expect(claims.dsid).toEqual(expect.any(String));

    const me = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", bearer(session.access_token));
    expect(me.status).toBe(200);
    expect(me.body.demo_mode).toBe("quick");
    expect(me.body.username).toBe(QUICK_DEMO_USERNAME);

    // Le compte modèle dédié existe, distinct de la copie de session.
    const templates = await query<
      (RowDataPacket & {
        id: string;
        email: string;
        is_demo: number;
        is_demo_template: number;
        demo_mode: string;
      })[]
    >("SELECT id, email, is_demo, is_demo_template, demo_mode FROM users WHERE email = ?", [
      QUICK_DEMO_EMAIL,
    ]);
    expect(templates).toHaveLength(1);
    expect(templates[0]?.is_demo).toBe(1);
    expect(templates[0]?.is_demo_template).toBe(1);
    expect(templates[0]?.demo_mode).toBe("quick");
    expect(String(templates[0]?.id)).not.toBe(session.user.id);

    const history = await request(app)
      .get("/api/v1/chat/history?limit=50")
      .set("Authorization", bearer(session.access_token));
    expect(history.status).toBe(200);
    expect(history.body.items).toHaveLength(2);
    expect(history.body.items[0].message_count).toBe(2);

    // Le compte modèle ne peut jamais être utilisé par une connexion classique.
    const templateLogin = await request(app).post("/api/v1/auth/login").send({
      email: QUICK_DEMO_EMAIL,
      password: "Test-password-2026",
    });
    expect(templateLogin.status).toBe(401);
    expect(templateLogin.body.error.code).toBe("INVALID_CREDENTIALS");
  });

  it("permet le chat et la suppression sans modifier le compte modèle", async () => {
    const session = await startQuickDemo();
    const template = await query<(RowDataPacket & { id: string })[]>(
      "SELECT id FROM users WHERE email = ? LIMIT 1",
      [QUICK_DEMO_EMAIL],
    );
    const templateId = String(template[0]?.id);
    expect(await countFor("conversations", templateId)).toBe(2);

    const chat = await request(app)
      .post("/api/v1/chat")
      .set("Authorization", bearer(session.access_token))
      .send({
        client_message_id: randomUUID(),
        message: "Comment prévenir l'hypertension ?",
      });
    expect(chat.status).toBe(200);
    expect(chat.body.usage.questions_remaining_today).toBe(19);

    const removed = await request(app)
      .delete(`/api/v1/chat/${chat.body.conversation_id}`)
      .set("Authorization", bearer(session.access_token));
    expect(removed.status).toBe(204);

    const history = await request(app)
      .get("/api/v1/chat/history?limit=50")
      .set("Authorization", bearer(session.access_token));
    expect(history.body.items).toHaveLength(2);
    expect(await countFor("conversations", templateId)).toBe(2);
  });

  it("isole deux visiteurs en accès rapide et les deux modes entre eux", async () => {
    const first = await startQuickDemo();
    const second = await startQuickDemo();
    const free = await startDemo();

    expect(first.user.id).not.toBe(second.user.id);
    expect(first.user.id).not.toBe(free.user.id);

    const history = await request(app)
      .get("/api/v1/chat/history")
      .set("Authorization", bearer(first.access_token));
    const conversationId = history.body.items[0].id as string;

    for (const token of [second.access_token, free.access_token]) {
      const attempt = await request(app)
        .get(`/api/v1/chat/${conversationId}`)
        .set("Authorization", bearer(token));
      expect(attempt.status).toBe(404);
    }
  });

  it("réinitialise le compte modèle de façon rejouable", async () => {
    await resetQuickDemoTemplate();
    const first = await query<RowDataPacket[]>(
      "SELECT id FROM users WHERE email = ? AND is_demo_template = 1",
      [QUICK_DEMO_EMAIL],
    );
    await resetQuickDemoTemplate();
    const second = await query<RowDataPacket[]>(
      "SELECT id FROM users WHERE email = ? AND is_demo_template = 1",
      [QUICK_DEMO_EMAIL],
    );

    expect(first).toHaveLength(1);
    expect(second).toHaveLength(1);
    expect(String(second[0]?.id)).not.toBe(String(first[0]?.id));
    expect(await countFor("conversations", String(second[0]?.id))).toBe(2);
  });
});

describe("protections communes aux deux modes", () => {
  it("bloque côté serveur le profil, la MFA, l'administration et la déconnexion classique", async () => {
    for (const session of [await startDemo(), await startQuickDemo()]) {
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
      expect(profile.body.demo_mode).toBe(session.user.demo_mode);
    }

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

  it("refuse la session dès qu'elle est expirée, dans les deux modes", async () => {
    for (const session of [await startDemo(), await startQuickDemo()]) {
      await execute(
        "UPDATE demo_sessions SET expires_at = DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 MINUTE) WHERE user_id = ?",
        [session.user.id],
      );

      for (const response of [
        await request(app)
          .get("/api/v1/chat/history")
          .set("Authorization", bearer(session.access_token)),
        await request(app)
          .get("/api/v1/auth/me")
          .set("Authorization", bearer(session.access_token)),
        await request(app)
          .post("/api/v1/chat")
          .set("Authorization", bearer(session.access_token))
          .send({ client_message_id: randomUUID(), message: "Bonjour" }),
      ]) {
        expect(response.status).toBe(401);
        expect(response.body.error.code).toBe("DEMO_EXPIRED");
      }
    }
  });

  it("révoque la session et supprime le compte jetable et ses données à la sortie", async () => {
    for (const session of [await startDemo(), await startQuickDemo()]) {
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

      expect(await countFor("users", userId)).toBe(0);
      expect(await countFor("conversations", userId)).toBe(0);
      expect(await countFor("demo_sessions", userId)).toBe(0);
    }

    // Le compte modèle d'accès rapide survit à la sortie des visiteurs.
    const template = await query<RowDataPacket[]>(
      "SELECT id FROM users WHERE email = ? AND is_demo_template = 1",
      [QUICK_DEMO_EMAIL],
    );
    expect(template).toHaveLength(1);
  });
});
