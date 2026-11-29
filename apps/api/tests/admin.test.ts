import type { Express } from "express";
import request from "supertest";
import { createApp } from "../src/app";
import { closeDatabase, execute } from "../src/lib/db";
import { resetRateLimits } from "../src/middleware/rate-limit";
import {
  bearer,
  csrfToken,
  registerUser,
  resetDatabase,
  TEST_PASSWORD,
  type TestSession,
} from "./helpers";

const app = createApp();

beforeEach(async () => {
  await resetDatabase();
  resetRateLimits();
});

afterAll(async () => {
  await closeDatabase();
});

async function makeAdmin(instance: Express): Promise<TestSession> {
  const session = await registerUser(instance);
  await execute("UPDATE users SET role = 'admin' WHERE id = ?", [session.user.id]);
  return session;
}

describe("administration", () => {
  it("crée une invitation et permet l'inscription", async () => {
    const admin = await makeAdmin(app);

    const invitation = await request(app)
      .post("/api/v1/admin/invitations")
      .set("Authorization", bearer(admin.access_token))
      .send({ email: "invite@example.test" });

    expect(invitation.status).toBe(201);
    expect(invitation.body.code).toMatch(/^inv_/);
    expect(invitation.body.email).toBe("invite@example.test");
    expect(invitation.body.email_sent).toBe(false);
    expect(new Date(invitation.body.expires_at).getTime()).toBeGreaterThan(Date.now());

    const registered = await request(app).post("/api/v1/auth/register").send({
      invitation_code: invitation.body.code,
      username: "Invité",
      email: "invite@example.test",
      password: TEST_PASSWORD,
    });

    expect(registered.status).toBe(201);
    expect(registered.body.user.email).toBe("invite@example.test");

    const users = await request(app)
      .get("/api/v1/admin/users")
      .set("Authorization", bearer(admin.access_token));

    expect(users.status).toBe(200);
    expect(users.body).toHaveLength(2);
    expect(users.body.map((user: { slot: number }) => user.slot)).toEqual([1, 2]);
    expect(users.body.some((user: { email: string }) => user.email === "invite@example.test")).toBe(
      true,
    );
  });

  it("suspend un compte, révoque ses sessions puis le réactive", async () => {
    const admin = await makeAdmin(app);
    const patient = await registerUser(app, { email: "patient@example.test" });

    const patientAgent = request.agent(app);
    const patientLogin = await patientAgent
      .post("/api/v1/auth/login")
      .send({ email: patient.email, password: patient.password });
    expect(patientLogin.status).toBe(200);
    const patientCsrf = await csrfToken(patientAgent);

    const suspended = await request(app)
      .put(`/api/v1/admin/users/${patient.user.id}/status`)
      .set("Authorization", bearer(admin.access_token))
      .send({ status: "suspended" });

    expect(suspended.status).toBe(200);
    expect(suspended.body.status).toBe("suspended");

    const login = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: patient.email, password: patient.password });
    expect(login.status).toBe(403);

    const refresh = await patientAgent
      .post("/api/v1/auth/refresh")
      .set("X-CSRF-Token", patientCsrf);
    expect(refresh.status).toBe(401);

    const reactivated = await request(app)
      .put(`/api/v1/admin/users/${patient.user.id}/status`)
      .set("Authorization", bearer(admin.access_token))
      .send({ status: "active" });
    expect(reactivated.status).toBe(200);
    expect(reactivated.body.status).toBe("active");

    const self = await request(app)
      .put(`/api/v1/admin/users/${admin.user.id}/status`)
      .set("Authorization", bearer(admin.access_token))
      .send({ status: "suspended" });
    expect(self.status).toBe(422);
    expect(self.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("expose les métriques, l'usage, les journaux et la configuration IA", async () => {
    const admin = await makeAdmin(app);

    const metrics = await request(app)
      .get("/api/v1/admin/metrics")
      .set("Authorization", bearer(admin.access_token));
    expect(metrics.status).toBe(200);
    expect(metrics.body).toMatchObject({
      users_total: 1,
      users_active: 1,
      users_suspended: 0,
      conversations_total: 0,
      messages_total: 0,
      questions_today: 0,
      emergencies_7d: 0,
      messages_blocked: 0,
      sources_approved: 0,
    });

    const usage = await request(app)
      .get("/api/v1/admin/usage")
      .set("Authorization", bearer(admin.access_token));
    expect(usage.status).toBe(200);
    expect(usage.body.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(usage.body.items).toHaveLength(1);
    expect(usage.body.items[0].email).toBe(admin.email);
    expect(usage.body.items[0].request_count).toBe(0);

    const updated = await request(app)
      .put("/api/v1/admin/ai-config")
      .set("Authorization", bearer(admin.access_token))
      .send({ daily_question_quota: 5, ai_temperature: 0.4, ai_model: "modele-test" });
    expect(updated.status).toBe(200);
    expect(updated.body).toMatchObject({
      daily_question_quota: 5,
      ai_temperature: 0.4,
      ai_model: "modele-test",
    });

    const config = await request(app)
      .get("/api/v1/admin/ai-config")
      .set("Authorization", bearer(admin.access_token));
    expect(config.status).toBe(200);
    expect(config.body.daily_question_quota).toBe(5);

    const logs = await request(app)
      .get("/api/v1/admin/logs")
      .set("Authorization", bearer(admin.access_token));
    expect(logs.status).toBe(200);
    expect(logs.body.items.some((item: { action: string }) => item.action === "admin.ai_config_updated")).toBe(
      true,
    );

    const invalid = await request(app)
      .put("/api/v1/admin/ai-config")
      .set("Authorization", bearer(admin.access_token))
      .send({ daily_question_quota: 0 });
    expect(invalid.status).toBe(422);
  });

  it("refuse une invitation hors bornes et une date invalide", async () => {
    const admin = await makeAdmin(app);

    const invitation = await request(app)
      .post("/api/v1/admin/invitations")
      .set("Authorization", bearer(admin.access_token))
      .send({ expires_in_days: 31 });
    expect(invitation.status).toBe(422);

    const usage = await request(app)
      .get("/api/v1/admin/usage?date=2026-02-31")
      .set("Authorization", bearer(admin.access_token));
    expect(usage.status).toBe(422);
  });
});
