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

    // Sans transport email, l'inscription ouvre l'écran d'avertissement
    // (`/verify-email?pending=1&delivery=failed`) ; on entre alors dans
    // l'application pour tester le portail de consentement.
    await expect(page).toHaveURL(/\/(app\/chat|verify-email)/);
    if (new URL(page.url()).pathname === "/verify-email") {
      await page.getByRole("link", { name: "Ouvrir l'application" }).click();
    }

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

  test("sans email de vérification, l'inscription mène à l'avertissement", async ({ page }) => {
    const email = uniqueEmail("sans-email");

    // L'API renvoie `email_verification_sent: false` quand aucun transport
    // d'email n'est configuré. On fixe cette réponse pour ne pas dépendre de
    // la configuration du serveur ni envoyer un vrai email.
    await page.route("**/auth/register", async (route) => {
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          access_token: "jeton-e2e-non-verifie",
          expires_in: 3600,
          user: {
            id: "00000000-0000-4000-8000-000000000000",
            username: "Awa E2E",
            email,
            role: "patient",
            status: "active",
            created_at: null,
            email_verified_at: null,
            mfa_enabled: false,
          },
          email_verification_sent: false,
        }),
      });
    });

    await page.goto("/register");
    await page.getByLabel("Nom ou pseudonyme").fill("Awa E2E");
    await page.getByLabel("Adresse email").fill(email);
    await page.getByLabel("Mot de passe", { exact: true }).fill(TEST_PASSWORD);
    await page.getByLabel("Confirmer le mot de passe").fill(TEST_PASSWORD);
    await page.getByRole("button", { name: "Créer mon compte" }).click();

    // Pas de chat : l'écran de vérification prévient que l'email n'est pas parti.
    await expect(page).toHaveURL(/\/verify-email\?pending=1&delivery=failed$/);
    await expect(page.getByRole("heading", { name: /Email non envoyé/ })).toBeVisible();
    await expect(page.getByRole("alert")).toContainText(
      "l'envoi n'est pas configuré sur le serveur",
    );
    await expect(page.getByRole("link", { name: "Ouvrir l'application" })).toHaveAttribute(
      "href",
      "/app/chat",
    );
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
