import request from "supertest";
import { createApp } from "../src/app";
import { closeDatabase } from "../src/lib/db";
import { totpCode } from "../src/lib/totp";
import { resetRateLimits } from "../src/middleware/rate-limit";
import { bearer, registerWithConsent, resetDatabase, type TestSession } from "./helpers";

const app = createApp();

beforeEach(async () => {
  await resetDatabase();
  await resetRateLimits();
});

afterAll(async () => {
  await closeDatabase();
});

function currentCode(secret: string): string {
  return totpCode(secret, Math.floor(Date.now() / 1000 / 30));
}

async function enableMfa(session: TestSession): Promise<{ secret: string; codes: string[] }> {
  const setup = await request(app)
    .post("/api/v1/auth/mfa/setup")
    .set("Authorization", bearer(session.access_token));
  expect(setup.status).toBe(200);
  expect(setup.body.secret).toEqual(expect.any(String));

  const enabled = await request(app)
    .post("/api/v1/auth/mfa/enable")
    .set("Authorization", bearer(session.access_token))
    .send({ code: currentCode(setup.body.secret) });
  expect(enabled.status).toBe(200);
  expect(enabled.body.recovery_codes).toHaveLength(8);

  return { secret: setup.body.secret, codes: enabled.body.recovery_codes as string[] };
}

describe("double authentification (TOTP)", () => {
  it("exige un code à la connexion après activation", async () => {
    const session = await registerWithConsent(app);
    const { secret } = await enableMfa(session);

    const login = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: session.email, password: session.password });

    expect(login.status).toBe(200);
    expect(login.body.mfa_required).toBe(true);
    expect(login.body.access_token).toBeUndefined();
    expect(login.body.challenge_token).toEqual(expect.any(String));

    const verify = await request(app).post("/api/v1/auth/mfa/verify").send({
      challenge_token: login.body.challenge_token,
      code: currentCode(secret),
    });
    expect(verify.status).toBe(200);
    expect(verify.body.access_token).toEqual(expect.any(String));

    const me = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", bearer(verify.body.access_token));
    expect(me.status).toBe(200);
    expect(me.body.mfa_enabled).toBe(true);
  });

  it("accepte un code de secours une seule fois", async () => {
    const session = await registerWithConsent(app);
    const { codes } = await enableMfa(session);

    const login = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: session.email, password: session.password });

    const first = await request(app).post("/api/v1/auth/mfa/verify").send({
      challenge_token: login.body.challenge_token,
      code: codes[0],
    });
    expect(first.status).toBe(200);

    const secondLogin = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: session.email, password: session.password });
    const replay = await request(app).post("/api/v1/auth/mfa/verify").send({
      challenge_token: secondLogin.body.challenge_token,
      code: codes[0],
    });
    expect(replay.status).toBe(401);
    expect(replay.body.error.code).toBe("INVALID_CODE");
  });

  it("refuse un code invalide et un défi falsifié", async () => {
    const session = await registerWithConsent(app);
    await enableMfa(session);

    const login = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: session.email, password: session.password });

    const wrong = await request(app).post("/api/v1/auth/mfa/verify").send({
      challenge_token: login.body.challenge_token,
      code: "000000",
    });
    expect(wrong.status).toBe(401);

    const forged = await request(app).post("/api/v1/auth/mfa/verify").send({
      challenge_token: `${login.body.challenge_token}x`,
      code: "000000",
    });
    expect(forged.status).toBe(401);
  });

  it("refuse d'activer la 2FA sans secret préalable", async () => {
    const session = await registerWithConsent(app);

    const response = await request(app)
      .post("/api/v1/auth/mfa/enable")
      .set("Authorization", bearer(session.access_token))
      .send({ code: "123456" });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("SETUP_REQUIRED");
  });

  it("désactive la 2FA avec un code valide", async () => {
    const session = await registerWithConsent(app);
    const { secret } = await enableMfa(session);

    const disabled = await request(app)
      .post("/api/v1/auth/mfa/disable")
      .set("Authorization", bearer(session.access_token))
      .send({ code: currentCode(secret) });
    expect(disabled.status).toBe(204);

    const login = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: session.email, password: session.password });
    expect(login.status).toBe(200);
    expect(login.body.access_token).toEqual(expect.any(String));
    expect(login.body.mfa_required).toBeUndefined();
  });
});
