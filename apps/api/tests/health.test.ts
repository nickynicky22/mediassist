import request from "supertest";
import { createApp } from "../src/app";
import { closeDatabase } from "../src/lib/db";

afterAll(async () => {
  await closeDatabase();
});

describe("GET /api/v1/health", () => {
  it("répond 200 avec un statut et l'état des dépendances", async () => {
    const response = await request(createApp()).get("/api/v1/health");

    expect(response.status).toBe(200);
    expect(["ok", "degraded"]).toContain(response.body.status);
    expect(response.body.dependencies).toHaveProperty("database");
    expect(response.body.dependencies).toHaveProperty("ai_service");
  });

  it("ajoute un identifiant de requête", async () => {
    const response = await request(createApp()).get("/api/v1/health");

    expect(response.headers["x-request-id"]).toBeDefined();
  });
});

describe("route inconnue", () => {
  it("renvoie l'enveloppe d'erreur standard", async () => {
    const response = await request(createApp()).get("/api/v1/inconnu");

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
    expect(response.body.error).toHaveProperty("request_id");
  });
});
