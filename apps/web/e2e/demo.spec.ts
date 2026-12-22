import { expect, test } from "@playwright/test";

const QUICK_MESSAGE =
  "Vous utilisez un compte de démonstration. Les données affichées sont fictives.";
const SEEDED_CONVERSATION = "Fièvre chez l'adulte : quand consulter ?";

test.describe("Mode démonstration", () => {
  test("la page de connexion propose un seul bouton de démo et l'accès rapide se fait en un clic", async ({
    page,
  }) => {
    await page.goto("/login");
    await expect(page.getByRole("heading", { name: "Découvrez notre application" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Se connecter" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Accès rapide à la démo" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Accès rapide à la démo" })).toHaveCount(1);
    await expect(page.getByRole("button", { name: "Tester sans compte" })).toHaveCount(0);
    await expect(page.getByText("Mode démo libre", { exact: true })).toHaveCount(0);
    await expect(page.getByText("Sans compte", { exact: true })).toHaveCount(0);

    // Aucun email ni mot de passe n'est demandé.
    await page.getByRole("button", { name: "Accès rapide à la démo" }).click();
    await expect(page).toHaveURL(/\/app\/chat/);

    await expect(page.getByText("COMPTE DÉMO", { exact: true })).toBeVisible();
    await expect(page.getByText(QUICK_MESSAGE)).toBeVisible();
    await expect(page.getByText("MODE DÉMO LIBRE", { exact: true })).toHaveCount(0);
    await expect(page.getByText("Camille Démo").first()).toBeVisible();

    // Les consentements sont déjà acceptés : le composer est disponible directement.
    await expect(page.locator("#chat-composer")).toBeVisible();
    await expect(page.locator("#chat-composer")).toBeEnabled();
    await expect(page.getByText(SEEDED_CONVERSATION).first()).toBeVisible();

    // Historique : les conversations fictives sont présentes.
    await page.getByRole("link", { name: "Historique" }).first().click();
    await expect(page).toHaveURL(/\/app\/history/);
    await expect(page.getByText("Préparer une consultation médicale").last()).toBeVisible();
    await expect(page.getByText(SEEDED_CONVERSATION).last()).toBeVisible();

    // Chat : poser une nouvelle question.
    await page.getByRole("link", { name: "Poser une question" }).click();
    await expect(page).toHaveURL(/\/app\/chat$/);
    await page.locator("#chat-composer").fill("Quels sont les symptômes du paludisme ?");
    await page.getByRole("button", { name: "Envoyer la question" }).click();

    await expect(page).toHaveURL(/\/app\/chat\/\d+/);
    await expect(page.getByText("Quels sont les symptômes du paludisme ?").first()).toBeVisible();
    await expect(page.getByText("Information générale").first()).toBeVisible();

    // La session démo survit à un rechargement de l'onglet.
    await page.reload();
    await expect(page.locator("#chat-composer")).toBeVisible();
    await expect(page.getByText("COMPTE DÉMO", { exact: true })).toBeVisible();
    await expect(page.getByText(QUICK_MESSAGE)).toBeVisible();
    await expect(page.getByText("Quels sont les symptômes du paludisme ?").first()).toBeVisible();

    // Le profil est bloqué et l'administration n'est pas proposée.
    await page.getByRole("link", { name: "Profil" }).first().click();
    await expect(page).toHaveURL(/\/app\/profile/);
    await expect(
      page.getByRole("heading", { name: "Profil indisponible en mode démonstration" }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Admin", exact: true })).toHaveCount(0);

    // Quitter la démonstration ramène à l'accueil et efface le jeton local.
    await page.getByRole("button", { name: "Quitter la démonstration" }).first().click();
    await expect(page).toHaveURL(/\/$/);
    await expect
      .poll(() => page.evaluate(() => sessionStorage.getItem("mediassist_demo_token")))
      .toBeNull();

    await page.goto("/login");
    await expect(page.getByRole("button", { name: "Accès rapide à la démo" })).toBeVisible();
  });

  test("une session démo expirée renvoie à la connexion", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: "Accès rapide à la démo" }).click();
    await expect(page).toHaveURL(/\/app\/chat/);
    await expect(page.getByText("COMPTE DÉMO", { exact: true })).toBeVisible();

    // Simule un jeton devenu invalide côté serveur (session expirée ou révoquée).
    await page.route("**/api/v1/auth/me", async (route) => {
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({
          error: {
            code: "DEMO_EXPIRED",
            message: "La session de démonstration a expiré. Relancez la démonstration.",
            request_id: "e2e-demo-expired",
          },
        }),
      });
    });

    await page.reload();
    await expect(page).toHaveURL(/\/login$/);
    expect(await page.evaluate(() => sessionStorage.getItem("mediassist_demo_token"))).toBeNull();
  });

  test("le mode démo fonctionne sur mobile", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/login");
    await page.getByRole("button", { name: "Accès rapide à la démo" }).click();

    await expect(page).toHaveURL(/\/app\/chat/);
    await expect(page.getByText("COMPTE DÉMO", { exact: true })).toBeVisible();
    await expect(page.getByText(QUICK_MESSAGE)).toBeVisible();
    await expect(page.locator("#chat-composer")).toBeVisible();

    await page.getByRole("link", { name: "Historique" }).click();
    await expect(page).toHaveURL(/\/app\/history/);
    await expect(page.getByText(SEEDED_CONVERSATION).last()).toBeVisible();

    await page.getByRole("button", { name: "Quitter la démonstration" }).first().click();
    await expect(page).toHaveURL(/\/$/);
    await expect
      .poll(() => page.evaluate(() => sessionStorage.getItem("mediassist_demo_token")))
      .toBeNull();
  });
});
