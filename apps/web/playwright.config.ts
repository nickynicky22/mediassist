import { defineConfig, devices } from "@playwright/test";

/**
 * Scénarios de bout en bout.
 *
 * Ils exigent la pile complète : MySQL (docker compose up), l'API
 * (`npm run dev -w @mediassist/api`, port 3000) et le serveur Vite
 * (port 5173, qui proxifie /api). Voir docs/29-tests-e2e.md.
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  timeout: 45_000,
  expect: { timeout: 8_000 },
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://127.0.0.1:5173",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    locale: "fr-FR",
    timezoneId: "Africa/Abidjan",
  },
  /* En local, `channel: "chrome"` réutilise Chrome déjà installé : aucun
     téléchargement de navigateur. En CI, c'est le Chromium de Playwright. */
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        ...(process.env.CI ? {} : { channel: "chrome" as const }),
      },
    },
  ],
});
