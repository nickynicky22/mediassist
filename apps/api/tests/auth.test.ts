import request from "supertest";
import { createApp } from "../src/app";
import { closeDatabase, execute } from "../src/lib/db";
import { resetRateLimits } from "../src/middleware/rate-limit";
import {
  acceptConsents,
  bearer,
  cookieFrom,
  countRows,
  csrfToken,
  registerUser,
  resetDatabase,
  sha256,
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

describe("POST /auth/register", () => {
  it("crée un compte sans invitation et renvoie une session", async () => {
    const response = await request(app).post("/api/v1/auth/register").send({
      username: "Awa",
      email: "Awa@Example.test",
      password: TEST_PASSWORD,
    });

    expect(response.status).toBe(201);
    expect(response.body.access_token).toEqual(expect.any(String));
    expect(response.body.refresh_token).toBeUndefined();
    expect(cookieFrom(response, "mediassist_refresh")).toEqual(expect.any(String));
    expect(response.body.expires_in).toBe(900);
    expect(response.body.user.email).toBe("awa@example.test");
    expect(response.body.user.role).toBe("patient");
    // Aucun transport email en test : l'inscription doit le dire au frontend.
    expect(response.body.email_verification_sent).toBe(false);
    expect(await countRows("users")).toBe(1);
  });

  it("refuse un email déjà utilisé", async () => {
    const first = await registerUser(app, { email: "doublon@example.test" });
    expect(first.user.email).toBe("doublon@example.test");

    const response = await request(app).post("/api/v1/auth/register").send({
      username: "Autre",
      email: "doublon@example.test",
      password: TEST_PASSWORD,
    });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("CONFLICT");
  });

  it("accepte plusieurs inscriptions sans plafond de comptes", async () => {
    for (const email of ["un@example.test", "deux@example.test", "trois@example.test"]) {
      await registerUser(app, { email });
    }

    const response = await request(app).post("/api/v1/auth/register").send({
      username: "Quatre",
      email: "quatre@example.test",
      password: TEST_PASSWORD,
    });

    expect(response.status).toBe(201);
    expect(await countRows("users")).toBe(4);
  });
});

describe("POST /auth/resend-verification", () => {
  it("répond 503 quand aucun transport email n'est configuré", async () => {
    const response = await request(app)
      .post("/api/v1/auth/resend-verification")
      .send({ email: "inconnu@example.test" });

    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe("MAIL_UNAVAILABLE");
  });
});

describe("adresses email anormalement longues", () => {
  it("répond 422 sans erreur interne dans les limites de débit", async () => {
    const email = `${"a".repeat(300)}@example.test`;

    const forgot = await request(app)
      .post("/api/v1/auth/forgot-password")
      .send({ email });
    expect(forgot.status).toBe(422);
    expect(forgot.body.error.code).toBe("VALIDATION_ERROR");

    const login = await request(app)
      .post("/api/v1/auth/login")
      .send({ email, password: TEST_PASSWORD });
    expect(login.status).toBe(422);
    expect(login.body.error.code).toBe("VALIDATION_ERROR");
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
      await resetRateLimits();
      const response = await request(app)
        .post("/api/v1/auth/login")
        .send({ email: session.email, password: "Mauvais-mot-de-passe-1" });
      expect(response.status).toBe(401);
    }

    await resetRateLimits();
    const fifth = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: session.email, password: "Mauvais-mot-de-passe-1" });
    expect(fifth.status).toBe(429);
    expect(fifth.body.error.code).toBe("RATE_LIMITED");

    await resetRateLimits();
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
  it("tourne le refresh token en cookie HttpOnly et révoque la famille en cas de rejeu", async () => {
    const session = await registerUser(app, { email: "refresh@example.test" });
    const agent = request.agent(app);

    const login = await agent
      .post("/api/v1/auth/login")
      .send({ email: session.email, password: session.password });
    expect(login.status).toBe(200);

    const oldCookie = cookieFrom(login, "mediassist_refresh");
    expect(oldCookie).toEqual(expect.any(String));
    expect(cookieFrom(login, "mediassist_csrf")).toEqual(expect.any(String));

    const csrf = await csrfToken(agent);
    const first = await agent.post("/api/v1/auth/refresh").set("X-CSRF-Token", csrf);
    expect(first.status).toBe(200);
    expect(cookieFrom(first, "mediassist_refresh")).not.toBe(oldCookie);

    const replay = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", `mediassist_refresh=${oldCookie}; mediassist_csrf=${csrf}`)
      .set("X-CSRF-Token", csrf);
    expect(replay.status).toBe(401);

    // Le rejeu révoque toute la famille : la session courante ne se renouvelle plus.
    const currentCsrf = await csrfToken(agent);
    const familyRevoked = await agent
      .post("/api/v1/auth/refresh")
      .set("X-CSRF-Token", currentCsrf);
    expect(familyRevoked.status).toBe(401);
  });

  it("refuse un rafraîchissement sans jeton CSRF", async () => {
    const agent = request.agent(app);
    await csrfToken(agent);

    const response = await agent.post("/api/v1/auth/refresh");
    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe("CSRF_INVALID");
  });

  it("révoque le refresh token à la déconnexion", async () => {
    const session = await registerUser(app, { email: "logout@example.test" });
    const agent = request.agent(app);

    const login = await agent
      .post("/api/v1/auth/login")
      .send({ email: session.email, password: session.password });
    const accessToken = login.body.access_token as string;
    const csrf = await csrfToken(agent);

    const logout = await agent
      .post("/api/v1/auth/logout")
      .set("Authorization", bearer(accessToken))
      .set("X-CSRF-Token", csrf);
    expect(logout.status).toBe(204);

    const refresh = await agent.post("/api/v1/auth/refresh").set("X-CSRF-Token", csrf);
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
