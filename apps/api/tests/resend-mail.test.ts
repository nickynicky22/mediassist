import request from "supertest";
import { vi } from "vitest";

describe("POST /auth/resend-verification avec un transport configuré", () => {
  it("signale qu'aucun email n'est parti au lieu d'annoncer un envoi", async () => {
    // Un transport est déclaré, mais l'adresse est inconnue : aucun message
    // ne peut partir. La réponse doit le dire (`email_sent: false`) tout en
    // restant identique pour ne pas révéler quels comptes existent.
    process.env.MAIL_API_KEY = "re_test_key";

    vi.resetModules();
    const { createApp } = await import("../src/app");

    const response = await request(createApp())
      .post("/api/v1/auth/resend-verification")
      .send({ email: "inconnu@example.test" });

    expect(response.status).toBe(202);
    expect(response.body).toEqual({ status: "accepted", email_sent: false });

    delete process.env.MAIL_API_KEY;
  });
});
