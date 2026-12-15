import { expect, test } from "@playwright/test";

test.describe("Mode démonstration", () => {
  test("parcours complet sans compte : chat, historique, profil bloqué, sortie", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: "Essayer la démo" }).click();

    await expect(page).toHaveURL(/\/app\/chat/);
    await expect(page.getByText("MODE DÉMONSTRATION")).toBeVisible();
    await expect(
      page.getByText(
        "Vous utilisez actuellement une version de démonstration. Les modifications effectuées ne concernent que les données de démonstration.",
      ),
    ).toBeVisible();

    // Les consentements sont déjà acceptés : le composer est disponible directement.
    await expect(page.locator("#chat-composer")).toBeVisible();
    await expect(page.locator("#chat-composer")).toBeEnabled();

    const seededConversation = "Fièvre chez l'adulte : quand consulter ?";
    await expect(page.getByText(seededConversation).first()).toBeVisible();

    // Historique : les conversations fictives sont présentes.
    await page.getByRole("link", { name: "Historique" }).first().click();
    await expect(page).toHaveURL(/\/app\/history/);
    await expect(page.getByText("Préparer une consultation médicale").last()).toBeVisible();
    await expect(page.getByText(seededConversation).last()).toBeVisible();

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
    await expect(page.getByText("MODE DÉMONSTRATION")).toBeVisible();
    await expect(page.getByText("Quels sont les symptômes du paludisme ?").first()).toBeVisible();

    // Le profil est bloqué et l'administration n'est pas proposée.
    await page.getByRole("link", { name: "Profil" }).first().click();
    await expect(page).toHaveURL(/\/app\/profile/);
    await expect(
      page.getByRole("heading", { name: "Profil indisponible en mode démonstration" }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Admin", exact: true })).toHaveCount(0);

    // Quitter la démonstration ramène à la connexion et efface le jeton local.
    await page.getByRole("button", { name: "Quitter la démonstration" }).first().click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("button", { name: "Essayer la démo" })).toBeVisible();
    expect(await page.evaluate(() => sessionStorage.getItem("mediassist_demo_token"))).toBeNull();
  });

  test("une session démo expirée renvoie à la connexion", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: "Essayer la démo" }).click();
    await expect(page).toHaveURL(/\/app\/chat/);
    await expect(page.getByText("MODE DÉMONSTRATION")).toBeVisible();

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
});
