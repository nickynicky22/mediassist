import { randomUUID } from "node:crypto";
import request from "supertest";
import { createApp } from "../src/app";
import { closeDatabase } from "../src/lib/db";
import { resetRateLimits } from "../src/middleware/rate-limit";
import { bearer, countRows, csrfToken, registerWithConsent, resetDatabase } from "./helpers";

const app = createApp();

beforeEach(async () => {
  await resetDatabase();
  await resetRateLimits();
});

afterAll(async () => {
  await closeDatabase();
});

describe("/profile", () => {
  it("modifie le pseudo et le mot de passe, puis révoque les sessions", async () => {
    const session = await registerWithConsent(app);

    const renamed = await request(app)
      .put("/api/v1/profile")
      .set("Authorization", bearer(session.access_token))
      .send({ username: "Awa Modifiée" });
    expect(renamed.status).toBe(200);
    expect(renamed.body.username).toBe("Awa Modifiée");

    const wrong = await request(app)
      .put("/api/v1/profile")
      .set("Authorization", bearer(session.access_token))
      .send({ current_password: "Mauvais-mot-de-passe-1", new_password: "Nouveau-mot-de-passe-2026" });
    expect(wrong.status).toBe(422);

    // Une session ouverte avant le changement doit être révoquée par celui-ci.
    const agent = request.agent(app);
    const login = await agent
      .post("/api/v1/auth/login")
      .send({ email: session.email, password: session.password });
    expect(login.status).toBe(200);
    const csrf = await csrfToken(agent);

    const changed = await request(app)
      .put("/api/v1/profile")
      .set("Authorization", bearer(session.access_token))
      .send({
        current_password: session.password,
        new_password: "Nouveau-mot-de-passe-2026",
      });
    expect(changed.status).toBe(200);

    const refresh = await agent.post("/api/v1/auth/refresh").set("X-CSRF-Token", csrf);
    expect(refresh.status).toBe(401);
  });

  it("exporte le profil, les consentements et les conversations", async () => {
    const session = await registerWithConsent(app);
    await request(app)
      .post("/api/v1/chat")
      .set("Authorization", bearer(session.access_token))
      .send({
        client_message_id: randomUUID(),
        message: "Quels sont les symptômes du paludisme ?",
      });

    const response = await request(app)
      .get("/api/v1/profile/export")
      .set("Authorization", bearer(session.access_token));

    expect(response.status).toBe(200);
    expect(response.body.user.email).toBe(session.email);
    expect(response.body.consents).toHaveLength(1);
    expect(response.body.conversations).toHaveLength(1);
    expect(response.body.conversations[0].messages).toHaveLength(2);
    expect(response.body.user.password_hash).toBeUndefined();
  });

  it("exige mot de passe et confirmation pour supprimer le compte", async () => {
    const session = await registerWithConsent(app);

    const wrongConfirmation = await request(app)
      .delete("/api/v1/profile")
      .set("Authorization", bearer(session.access_token))
      .send({ password: session.password, confirmation: "supprimer" });
    expect(wrongConfirmation.status).toBe(422);

    const wrongPassword = await request(app)
      .delete("/api/v1/profile")
      .set("Authorization", bearer(session.access_token))
      .send({ password: "Mauvais-mot-de-passe-1", confirmation: "SUPPRIMER" });
    expect(wrongPassword.status).toBe(422);

    const deleted = await request(app)
      .delete("/api/v1/profile")
      .set("Authorization", bearer(session.access_token))
      .send({ password: session.password, confirmation: "SUPPRIMER" });
    expect(deleted.status).toBe(200);
    expect(deleted.body.status).toBe("deleted");
    expect(await countRows("users")).toBe(0);

    const login = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: session.email, password: session.password });
    expect(login.status).toBe(401);
  });

  it("refuse une mise à jour vide", async () => {
    const session = await registerWithConsent(app);

    const response = await request(app)
      .put("/api/v1/profile")
      .set("Authorization", bearer(session.access_token))
      .send({});

    expect(response.status).toBe(422);
  });
});
