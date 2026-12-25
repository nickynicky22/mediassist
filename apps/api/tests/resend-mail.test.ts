import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetRateLimits } from "../src/middleware/rate-limit";

describe("POST /auth/resend-verification avec un transport configuré", () => {
  beforeEach(async () => {
    await resetRateLimits();
  });

  it("répond de façon neutre pour une adresse inconnue, sans révéler de compte", async () => {
    // Un transport est déclaré, mais l'adresse est inconnue : la réponse est
    // exactement la même que pour un compte non vérifié (pas d'énumération).
    process.env.MAIL_API_KEY = "re_test_key";

    vi.resetModules();
    const { createApp } = await import("../src/app");

    try {
      const response = await request(createApp())
        .post("/api/v1/auth/resend-verification")
        .send({ email: "inconnu@example.test" });

      expect(response.status).toBe(202);
      expect(response.body).toEqual({ status: "accepted" });
      expect("email_sent" in response.body).toBe(false);
    } finally {
      delete process.env.MAIL_API_KEY;
      const freshDb = await import("../src/lib/db");
      await freshDb.closeDatabase();
    }
  });
});
