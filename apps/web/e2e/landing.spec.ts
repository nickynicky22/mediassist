import { expect, test } from "@playwright/test";

test.describe("Accueil public", () => {
  test("affiche le titre éditorial et les sections", async ({ page }) => {
    await page.goto("/");

    const title = page.getByRole("heading", { level: 1 });
    await expect(title).toBeVisible();
    await expect(title).toContainText("Comprendre une information de santé");
    await expect(title).toContainText("sans diagnostic");

    await expect(page.getByRole("heading", { name: "Comment MediAssist répond" })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Ce qu'il ne fera pas pour vous" }),
    ).toBeVisible();

    const figures = page.getByRole("definition").filter({ hasText: /^0\d$/ });
    await expect(figures).toHaveCount(3);
  });

  test("« Poser une question » mène à l'inscription", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Poser une question" }).click();
    await expect(page).toHaveURL(/\/register$/);
    await expect(page.getByRole("button", { name: "Créer mon compte" })).toBeVisible();
  });

  test("le sommaire mène à la section de fonctionnement", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Voir comment il répond" }).click();
    await expect(page).toHaveURL(/#fonctionnement$/);
    await expect(page.getByRole("heading", { name: "Comment MediAssist répond" })).toBeVisible();
  });

  test.describe("Mouvement réduit", () => {
    test.use({ reducedMotion: "reduce" });

    test("le contenu reste lisible sans animation", async ({ page }) => {
      await page.goto("/");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(
        page.getByRole("heading", { name: "Ce qu'il ne fera pas pour vous" }),
      ).toBeVisible();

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
    await page.getByRole("link", { name: "Mentions légales et données" }).click();
    await expect(page).toHaveURL(/\/mentions-legales$/);
    await expect(page.getByRole("heading", { level: 1, name: "Mentions légales" })).toBeVisible();
  });
});
