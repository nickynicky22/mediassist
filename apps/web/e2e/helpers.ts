import { expect, type APIRequestContext } from "@playwright/test";

export const TEST_PASSWORD = "Test-password-2026";

let counter = 0;

/** Chaque exécution crée ses propres comptes : aucun nettoyage manuel. */
export function uniqueEmail(prefix = "e2e"): string {
  counter += 1;
  return `${prefix}-${Date.now()}-${counter}@example.test`;
}

/** Crée un compte par l'API, sans passer par l'écran d'inscription. */
export async function registerViaApi(
  request: APIRequestContext,
  email: string,
  password: string = TEST_PASSWORD,
): Promise<void> {
  const response = await request.post("/api/v1/auth/register", {
    data: { username: "Compte E2E", email, password },
    headers: { Origin: "http://127.0.0.1:5173" },
  });

  expect(response.ok(), `inscription API : ${response.status()} ${await response.text()}`).toBe(
    true,
  );
}

/** Coche tous les documents du portail de consentement puis valide. */
export async function acceptAllConsents(page: import("@playwright/test").Page): Promise<void> {
  const boxes = page.locator('label:has(input[type="checkbox"])');
  const count = await boxes.count();
  for (let index = 0; index < count; index += 1) {
    await boxes.nth(index).click();
  }
  await page.getByRole("button", { name: "Accepter et continuer" }).click();
}
