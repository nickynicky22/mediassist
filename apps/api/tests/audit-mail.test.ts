import request from "supertest";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app";
import { closeDatabase } from "../src/lib/db";
import { resetRateLimits } from "../src/middleware/rate-limit";
import { registerUser, resetDatabase } from "./helpers";

const app = createApp();

beforeEach(async () => {
  await resetDatabase();
  await resetRateLimits();
});

afterEach(async () => {
  await resetRateLimits();
});

afterAll(async () => {
  await closeDatabase();
});

describe("resend-verification — anti-énumération et limite par IP", () => {
  it("donne la même réponse pour un email inconnu et un compte non vérifié", async () => {
    const session = await registerUser(app, { email: "non-verifie@example.test" });

    process.env.MAIL_API_KEY = "re_test_key";
    vi.resetModules();
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response("{}", { status: 200 }));
    const { createApp: createFreshApp } = await import("../src/app");
    const freshApp = createFreshApp();

    try {
      const unknown = await request(freshApp)
        .post("/api/v1/auth/resend-verification")
        .send({ email: "inconnu@example.test" });
      const known = await request(freshApp)
        .post("/api/v1/auth/resend-verification")
        .send({ email: session.email });

      expect(unknown.status).toBe(202);
      expect(known.status).toBe(202);
      // Aucune différence de corps : impossible de savoir si le compte existe.
      expect(unknown.body).toEqual({ status: "accepted" });
      expect(known.body).toEqual({ status: "accepted" });
      expect(JSON.stringify(unknown.body)).toBe(JSON.stringify(known.body));
    } finally {
      fetchMock.mockRestore();
      delete process.env.MAIL_API_KEY;
      const freshDb = await import("../src/lib/db");
      await freshDb.closeDatabase();
    }
  });

  it("limite les renvois de vérification par IP malgré des emails différents", async () => {
    process.env.MAIL_API_KEY = "re_test_key";
    vi.resetModules();
    const { createApp: createFreshApp } = await import("../src/app");
    const freshApp = createFreshApp();

    try {
      let blocked = 0;
      for (let attempt = 0; attempt < 15; attempt += 1) {
        const response = await request(freshApp)
          .post("/api/v1/auth/resend-verification")
          .send({ email: `inconnu-${attempt}@example.test` });

        if (response.status === 429) {
          blocked += 1;
          expect(response.body.error.code).toBe("RATE_LIMITED");
        }
      }

      expect(blocked).toBeGreaterThan(0);
    } finally {
      delete process.env.MAIL_API_KEY;
      const freshDb = await import("../src/lib/db");
      await freshDb.closeDatabase();
    }
  });
});
