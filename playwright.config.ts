import { defineConfig, devices } from "@playwright/test";

/**
 * Browser journeys on desktop and mobile. Uses Chrome from CHROME_PATH when
 * set (for example /usr/bin/google-chrome), otherwise Playwright's Chromium
 * (`npx playwright install chromium` once).
 *
 * The server is built and started WITHOUT Supabase variables so the
 * "not configured" state is exercised deterministically.
 */
const PORT = Number(process.env.E2E_PORT ?? 3100);
const launchOptions = process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : undefined;

export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  expect: { timeout: 7_000 },
  fullyParallel: true,
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${PORT}`, launchOptions, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], launchOptions } },
    { name: "mobile", use: { ...devices["Pixel 7"], launchOptions } },
  ],
  webServer: {
    command: `npx next build && npx next start --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
    env: {
      NEXT_PUBLIC_SUPABASE_URL: "",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "",
      SUPABASE_SERVICE_ROLE_KEY: "",
      COMPANIES_HOUSE_MODE: "fixture",
      COMPANIES_HOUSE_API_KEY: "",
    },
  },
});
