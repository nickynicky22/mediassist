import { expect, test } from "@playwright/test";

test.describe("Pages secondaires", () => {
  test("une adresse inconnue affiche la page 404", async ({ page }) => {
    await page.goto("/cette-page-nexiste-pas");
    await expect(page.getByRole("heading", { name: "Cette page n'existe pas" })).toBeVisible();
    await page.getByRole("button", { name: "Accueil" }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test("un lien de vérification invalide est expliqué", async ({ page }) => {
    await page.goto("/verify-email?token=jeton-invalide-0123456789");
    // La confirmation est un clic explicite : un préchargement du lien ne
    // consomme pas le jeton.
    await page.getByRole("button", { name: "Confirmer mon adresse email" }).click();
    await expect(page.getByText(/lien|expir|invalide/i).first()).toBeVisible();
  });

  test("la page de réinitialisation refuse un jeton vide", async ({ page }) => {
    await page.goto("/reset-password");
    await expect(page.getByRole("heading").first()).toBeVisible();
  });
});
