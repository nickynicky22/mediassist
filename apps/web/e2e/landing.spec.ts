import { expect, test } from "@playwright/test";

test.describe("Accueil public", () => {
  test("affiche le titre éditorial et les sections", async ({ page }) => {
    await page.goto("/");

    const title = page.getByRole("heading", { level: 1 });
    await expect(title).toBeVisible();
    await expect(title).toContainText("Comprendre une information de santé");
    await expect(title).toContainText("sans diagnostic");

    await expect(page.getByRole("heading", { name: "Comment il répond" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Ce qu'il ne fera pas" })).toBeVisible();
  });

  test("« Poser une question » mène à l'inscription", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Poser une question" }).click();
    await expect(page).toHaveURL(/\/register$/);
    await expect(page.getByRole("button", { name: "Créer mon compte" })).toBeVisible();
  });

  test("le sommaire mène à la section de fonctionnement", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Comment ça marche" }).click();
    await expect(page).toHaveURL(/#fonctionnement$/);
    await expect(page.getByRole("heading", { name: "Comment il répond" })).toBeVisible();
  });

  test.describe("Mouvement réduit", () => {
    test.use({ reducedMotion: "reduce" });

    test("le contenu reste lisible sans animation", async ({ page }) => {
      await page.goto("/");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.getByRole("heading", { name: "Ce qu'il ne fera pas" })).toBeVisible();

      // Garantie d'accessibilité : aucune section ne reste invisible.
      const invisible = await page.evaluate(
        () =>
          [...document.querySelectorAll("main *")].filter((element) => {
            const box = element.getBoundingClientRect();
            return getComputedStyle(element).opacity === "0" && box.height > 40 && box.width > 40;
          }).length,
      );
      expect(invisible).toBe(0);
    });
  });

  test("le pied de page ouvre les mentions légales", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Mentions légales", exact: true }).click();
    await expect(page).toHaveURL(/\/mentions-legales$/);
    await expect(page.getByRole("heading", { level: 1, name: "Mentions légales" })).toBeVisible();
  });
});
