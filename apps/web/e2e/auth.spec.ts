import { expect, test } from "@playwright/test";
import { TEST_PASSWORD, acceptAllConsents, registerViaApi, uniqueEmail } from "./helpers";

test.describe("Comptes", () => {
  test("inscription : consentement obligatoire, puis on peut écrire", async ({ page }) => {
    const email = uniqueEmail("inscription");

    await page.goto("/register");
    await page.getByLabel("Nom ou pseudonyme").fill("Awa E2E");
    await page.getByLabel("Adresse email").fill(email);
    await page.getByLabel("Mot de passe", { exact: true }).fill(TEST_PASSWORD);
    await page.getByLabel("Confirmer le mot de passe").fill(TEST_PASSWORD);
    await page.getByRole("button", { name: "Créer mon compte" }).click();

    await expect(page).toHaveURL(/\/app\/chat/);
    await expect(
      page.getByRole("heading", { name: "Prenez connaissance du cadre." }),
    ).toBeVisible();

    // Le bouton reste inactif tant que les documents ne sont pas acceptés.
    await expect(page.getByRole("button", { name: "Accepter et continuer" })).toBeDisabled();

    await acceptAllConsents(page);
    await expect(page.locator("#chat-composer")).toBeVisible();
    await expect(page.locator("#chat-composer")).toBeEnabled();
  });

  test("la session survit à un rechargement", async ({ page, request }) => {
    const email = uniqueEmail("session");
    await registerViaApi(request, email);

    await page.goto("/login");
    await page.getByLabel("Adresse email").fill(email);
    await page.getByLabel("Mot de passe", { exact: true }).fill(TEST_PASSWORD);
    await page.getByRole("button", { name: "Se connecter" }).click();

    await expect(page).toHaveURL(/\/app\//);
    await page.reload();
    await expect(page).toHaveURL(/\/app\//);
    await expect(page.getByRole("link", { name: "MediAssist, accueil" }).first()).toBeVisible();
  });

  test("un mot de passe erroné affiche un message clair", async ({ page, request }) => {
    const email = uniqueEmail("erreur");
    await registerViaApi(request, email);

    await page.goto("/login");
    await page.getByLabel("Adresse email").fill(email);
    await page.getByLabel("Mot de passe", { exact: true }).fill("Mauvais-mot-de-passe-2026");
    await page.getByRole("button", { name: "Se connecter" }).click();

    await expect(page.getByRole("alert")).toContainText("Email ou mot de passe incorrect");
    await expect(page).toHaveURL(/\/login$/);
  });

  test("sans session, l'espace personnel renvoie à la connexion", async ({ page }) => {
    await page.goto("/app/chat");
    await expect(page).toHaveURL(/\/(login|register)$/);
  });
});
