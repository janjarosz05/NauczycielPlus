import { defineConfig } from "@playwright/test";

/**
 * Testy wersji HTML: przeglądarka otwiera html/nauczyciel-plus.html prosto z dysku (file://),
 * tak jak nauczyciel. OpenAI jest podstawione (page.route), więc testy nie płacą i nie potrzebują klucza.
 * Uruchomienie: npm run e2e:html
 */
export default defineConfig({
  testDir: "tests",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [["list"], ["html", { open: "never", outputFolder: "../playwright-report-html" }]] : "list",
  outputDir: "../test-results/html",
  use: {
    browserName: "chromium",
    viewport: { width: 1280, height: 900 },
    trace: process.env.CI ? "retain-on-failure" : "off",
  },
});
