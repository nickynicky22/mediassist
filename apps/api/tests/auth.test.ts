import request from "supertest";
import { createApp } from "../src/app";
import { closeDatabase, execute } from "../src/lib/db";
import { resetRateLimits } from "../src/middleware/rate-limit";
import {
  acceptConsents,
  bearer,
  countRows,
  createInvitation,
  registerUser,
  resetDatabase,
  sha256,
  TEST_PASSWORD,
} from "./helpers";

const app = createApp();

beforeEach(async () => {
  await resetDatabase();
  resetRateLimits();
});

afterAll(async () => {
  await closeDatabase();
});

describe("POST /auth/register", () => {
  it("crée un compte avec une invitation valide et renvoie une session", async () => {
    const code = "invitation-register-01";
    await createInvitation(code);

    const response = await request(app).post("/api/v1/auth/register").send({
      invitation_code: code,
      username: "Awa",
      email: "Awa@Example.test",
      password: TEST_PASSWORD,
    });

    expect(response.status).toBe(201);
    expect(response.body.access_token).toEqual(expect.any(String));
    expect(response.body.refresh_token).toEqual(expect.any(String));
    expect(response.body.expires_in).toBe(900);
    expect(response.body.user.email).toBe("awa@example.test");
    expect(response.body.user.role).toBe("patient");
    expect(await countRows("users")).toBe(1);
  });

  it("refuse une invitation déjà utilisée", async () => {
    const code = "invitation-single-use";
    await createInvitation(code);

    const first = await request(app).post("/api/v1/auth/register").send({
      invitation_code: code,
      username: "Premier",
      email: "premier@example.test",
      password: TEST_PASSWORD,
    });
    expect(first.status).toBe(201);

    const second = await request(app).post("/api/v1/auth/register").send({
      invitation_code: code,
      username: "Second",
      email: "second@example.test",
      password: TEST_PASSWORD,
    });

    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe("INVITATION_INVALID");
  });

  it("refuse un email déjà utilisé", async () => {
    const first = await registerUser(app, { email: "doublon@example.test" });
    expect(first.user.email).toBe("doublon@example.test");

    const code = "invitation-doublon-02";
    await createInvitation(code);

    const response = await request(app).post("/api/v1/auth/register").send({
      invitation_code: code,
      username: "Autre",
      email: "doublon@example.test",
      password: TEST_PASSWORD,
    });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("CONFLICT");
  });

  it("refuse le quatrième compte du pilote", async () => {
    await registerUser(app, { email: "un@example.test" });
    await registerUser(app, { email: "deux@example.test" });
    await registerUser(app, { email: "trois@example.test" });

    const code = "invitation-quatrieme";
    await createInvitation(code);

    const response = await request(app).post("/api/v1/auth/register").send({
      invitation_code: code,
      username: "Quatre",
      email: "quatre@example.test",
      password: TEST_PASSWORD,
    });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("ACCOUNT_LIMIT_REACHED");
    expect(await countRows("users")).toBe(3);
  });
});

describe("POST /auth/login", () => {
  it("connecte un compte et permet de lire /auth/me", async () => {
    const session = await registerUser(app, { email: "login@example.test" });

    const wrong = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: session.email, password: "Mauvais-mot-de-passe-1" });
    expect(wrong.status).toBe(401);
    expect(wrong.body.error.code).toBe("INVALID_CREDENTIALS");

    const login = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: session.email, password: session.password });
    expect(login.status).toBe(200);
    expect(login.body.user.email).toBe(session.email);

    const me = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", bearer(login.body.access_token));
    expect(me.status).toBe(200);
    expect(me.body.id).toBe(session.user.id);
  });

  it("verrouille le compte après cinq échecs", async () => {
    const session = await registerUser(app, { email: "lock@example.test" });

    for (let attempt = 1; attempt <= 4; attempt += 1) {
      resetRateLimits();
      const response = await request(app)
        .post("/api/v1/auth/login")
        .send({ email: session.email, password: "Mauvais-mot-de-passe-1" });
      expect(response.status).toBe(401);
    }

    resetRateLimits();
    const fifth = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: session.email, password: "Mauvais-mot-de-passe-1" });
    expect(fifth.status).toBe(429);
    expect(fifth.body.error.code).toBe("RATE_LIMITED");

    resetRateLimits();
    const correct = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: session.email, password: session.password });
    expect(correct.status).toBe(429);
    expect(Number(correct.headers["retry-after"])).toBeGreaterThan(0);
  });

  it("refuse un compte suspendu", async () => {
    const session = await registerUser(app, { email: "suspendu@example.test" });
    await execute("UPDATE users SET status = 'suspended' WHERE id = ?", [session.user.id]);

    const login = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: session.email, password: session.password });
    expect(login.status).toBe(403);

    const me = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", bearer(session.access_token));
    expect(me.status).toBe(403);
  });
});

describe("sessions", () => {
  it("fait tourner le refresh token et révoque la famille en cas de réutilisation", async () => {
    const session = await registerUser(app, { email: "refresh@example.test" });

    const first = await request(app)
      .post("/api/v1/auth/refresh")
      .send({ refresh_token: session.refresh_token });
    expect(first.status).toBe(200);
    expect(first.body.refresh_token).not.toBe(session.refresh_token);

    const reused = await request(app)
      .post("/api/v1/auth/refresh")
      .send({ refresh_token: session.refresh_token });
    expect(reused.status).toBe(401);
    expect(reused.body.error.code).toBe("TOKEN_EXPIRED");

    const familyRevoked = await request(app)
      .post("/api/v1/auth/refresh")
      .send({ refresh_token: first.body.refresh_token });
    expect(familyRevoked.status).toBe(401);
  });

  it("révoque le refresh token à la déconnexion", async () => {
    const session = await registerUser(app, { email: "logout@example.test" });

    const logout = await request(app)
      .post("/api/v1/auth/logout")
      .set("Authorization", bearer(session.access_token))
      .send({ refresh_token: session.refresh_token });
    expect(logout.status).toBe(204);

    const refresh = await request(app)
      .post("/api/v1/auth/refresh")
      .send({ refresh_token: session.refresh_token });
    expect(refresh.status).toBe(401);
  });
});

describe("mot de passe oublié", () => {
  it("répond 202 pour un email inconnu et permet une réinitialisation valide", async () => {
    const session = await registerUser(app, { email: "reset@example.test" });

    const unknown = await request(app)
      .post("/api/v1/auth/forgot-password")
      .send({ email: "inconnu@example.test" });
    expect(unknown.status).toBe(202);

    const known = await request(app)
      .post("/api/v1/auth/forgot-password")
      .send({ email: session.email });
    expect(known.status).toBe(202);

    const token = "reset-token-for-integration-tests";
    await execute(
      `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
       VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 30 MINUTE))`,
      [session.user.id, sha256(token)],
    );

    const reset = await request(app)
      .post("/api/v1/auth/reset-password")
      .send({ token, new_password: "Nouveau-mot-de-passe-2026" });
    expect(reset.status).toBe(204);

    const oldLogin = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: session.email, password: session.password });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: session.email, password: "Nouveau-mot-de-passe-2026" });
    expect(newLogin.status).toBe(200);

    const reuse = await request(app)
      .post("/api/v1/auth/reset-password")
      .send({ token, new_password: "Encore-un-autre-2026" });
    expect(reuse.status).toBe(422);
  });

  it("liste les documents de consentement et enregistre une acceptation", async () => {
    const session = await registerUser(app, { email: "consent@example.test" });
    await acceptConsents(app, session.access_token, ["medical_disclaimer", "privacy_policy"]);

    const response = await request(app)
      .get("/api/v1/consents")
      .set("Authorization", bearer(session.access_token));

    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(3);
    const medical = response.body.find(
      (item: { document_type: string }) => item.document_type === "medical_disclaimer",
    );
    expect(medical.accepted_version).toBe(medical.current_version);
  });
});
