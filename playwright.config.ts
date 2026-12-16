import { defineConfig } from "@playwright/test";

const PORT = 3100;

/**
 * Testy klikania (e2e): przeglądarka klika zbudowaną aplikację tak jak nauczyciel.
 * Lokalnie: `npm run build`, potem `npm run e2e`. W CI to samo robi .github/workflows/ci.yml.
 */
export default defineConfig({
  testDir: "e2e",
  timeout: 120_000,
  expect: { timeout: 20_000 },
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    browserName: "chromium",
    viewport: { width: 1280, height: 900 },
    trace: process.env.CI ? "retain-on-failure" : "off",
  },
  webServer: {
    command: `npm run start -- -p ${PORT}`,
    // Cały zestaw klika z jednego adresu szybciej niż nauczyciel, więc limit zapytań na minutę jest tu wyższy.
    // Sam limit sprawdzają testy jednostkowe (src/lib/ai/server).
    env: { NP_RATE_PER_MINUTE: "1000" },
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
