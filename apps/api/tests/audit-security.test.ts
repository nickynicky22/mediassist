import { randomUUID } from "node:crypto";
import request from "supertest";
import { createApp } from "../src/app";
import { closeDatabase, execute } from "../src/lib/db";
import { totpCode } from "../src/lib/totp";
import { resetRateLimits } from "../src/middleware/rate-limit";
import {
  bearer,
  registerWithConsent,
  resetDatabase,
  TEST_PASSWORD,
} from "./helpers";

const app = createApp();

beforeEach(async () => {
  await resetDatabase();
  await resetRateLimits();
});

afterAll(async () => {
  await closeDatabase();
});

describe("audit sécurité — régressions corrigées", () => {
  it("refuse l'adresse email réservée au compte modèle de démonstration", async () => {
    // Sans ce refus, un visiteur crée un compte ordinaire sur l'adresse du
    // modèle : l'accès rapide échoue ensuite pour tout le monde (HTTP 500).
    const registration = await request(app).post("/api/v1/auth/register").send({
      username: "Pirate",
      email: "demo.rapide@demo.invalid",
      password: TEST_PASSWORD,
    });

    expect(registration.status).toBe(422);
    expect(registration.body.error.code).toBe("VALIDATION_ERROR");

    const demo = await request(app).post("/api/v1/demo/quick");
    expect(demo.status).toBe(201);
    expect(demo.body.user.username).toBe("Camille Démo");
  });

  it("refuse toute adresse du domaine de démonstration réservé", async () => {
    const registration = await request(app).post("/api/v1/auth/register").send({
      username: "Pirate",
      email: `demo+quick+${randomUUID()}@demo.invalid`,
      password: TEST_PASSWORD,
    });

    expect(registration.status).toBe(422);
  });

  it("limite les demandes de mot de passe oublié par IP, même avec des emails différents", async () => {
    let blocked = 0;

    for (let attempt = 0; attempt < 15; attempt += 1) {
      const response = await request(app)
        .post("/api/v1/auth/forgot-password")
        .send({ email: `cible-${attempt}@example.test` });

      if (response.status === 429) {
        blocked += 1;
        expect(response.body.error.code).toBe("RATE_LIMITED");
      }
    }

    expect(blocked).toBeGreaterThan(0);
  });

  it("limite les tentatives de désactivation de la 2FA par compte", async () => {
    const session = await registerWithConsent(app);

    const setup = await request(app)
      .post("/api/v1/auth/mfa/setup")
      .set("Authorization", bearer(session.access_token));
    expect(setup.status).toBe(200);
    const secret = setup.body.secret as string;

    const enabled = await request(app)
      .post("/api/v1/auth/mfa/enable")
      .set("Authorization", bearer(session.access_token))
      .send({ code: totpCode(secret, Math.floor(Date.now() / 1000 / 30)) });
    expect(enabled.status).toBe(200);

    let blocked = 0;
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const response = await request(app)
        .post("/api/v1/auth/mfa/disable")
        .set("Authorization", bearer(session.access_token))
        .send({ code: "000000" });

      if (response.status === 429) {
        blocked += 1;
        expect(response.body.error.code).toBe("RATE_LIMITED");
      }
    }

    expect(blocked).toBeGreaterThan(0);
  });

  it("limite la génération de secrets 2FA par compte", async () => {
    const session = await registerWithConsent(app);
    let blocked = 0;

    for (let attempt = 0; attempt < 15; attempt += 1) {
      const response = await request(app)
        .post("/api/v1/auth/mfa/setup")
        .set("Authorization", bearer(session.access_token));

      if (response.status === 429) {
        blocked += 1;
        expect(response.body.error.code).toBe("RATE_LIMITED");
      }
    }

    expect(blocked).toBeGreaterThan(0);
  });

  it("refuse un curseur d'historique invalide en 422, jamais en 500", async () => {
    const session = await registerWithConsent(app);
    const forged = Buffer.from(
      JSON.stringify({ updated_at: "pas-une-date", id: "1" }),
      "utf8",
    ).toString("base64url");

    const response = await request(app)
      .get(`/api/v1/chat/history?cursor=${forged}`)
      .set("Authorization", bearer(session.access_token));

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("refuse un curseur de messages invalide en 422, jamais en 500", async () => {
    const session = await registerWithConsent(app);
    const chat = await request(app)
      .post("/api/v1/chat")
      .set("Authorization", bearer(session.access_token))
      .send({ client_message_id: randomUUID(), message: "Quels sont les symptômes du paludisme ?" });
    expect(chat.status).toBe(200);
    const conversationId = chat.body.conversation_id as string;

    const forged = Buffer.from(JSON.stringify({ id: "1 OR 1=1" }), "utf8").toString(
      "base64url",
    );
    const response = await request(app)
      .get(`/api/v1/chat/${conversationId}?before=${forged}`)
      .set("Authorization", bearer(session.access_token));

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("ne révèle pas qu'un compte est suspendu sans le bon mot de passe", async () => {
    const session = await registerWithConsent(app);
    await execute("UPDATE users SET status = 'suspended' WHERE id = ?", [session.user.id]);

    const wrong = await request(app).post("/api/v1/auth/login").send({
      email: session.email,
      password: "Mauvais-mot-de-passe-2026",
    });
    expect(wrong.status).toBe(401);
    expect(wrong.body.error.code).toBe("INVALID_CREDENTIALS");

    // Le bon mot de passe indique toujours que le compte est suspendu.
    const correct = await request(app).post("/api/v1/auth/login").send({
      email: session.email,
      password: session.password,
    });
    expect(correct.status).toBe(403);
    expect(correct.body.error.code).toBe("FORBIDDEN");
  });

  it("ne divulgue pas une éventuelle injection XSS dans une réponse stockée", async () => {
    const session = await registerWithConsent(app);
    const payload = '<script>alert("xss")</script><img src=x onerror=alert(1)>';

    const chat = await request(app)
      .post("/api/v1/chat")
      .set("Authorization", bearer(session.access_token))
      .send({ client_message_id: randomUUID(), message: payload });
    expect(chat.status).toBe(200);

    // L'API renvoie le texte brut en JSON : le frontend React l'échappe.
    // On vérifie qu'aucun champ HTML n'est interprété côté serveur.
    expect(chat.body.user_message.content).toBe(payload.trim());
    expect(chat.body.assistant_message.content).not.toContain("<script>");
  });
});
