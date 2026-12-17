import { defineConfig, devices } from "@playwright/test";

/** Opt-in journeys against a real Supabase dev project. See live.spec.ts. */
const launchOptions = process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : undefined;
export default defineConfig({
  testDir: ".",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  workers: 1,
  reporter: [["list"]],
  use: { baseURL: process.env.LIVE_BASE_URL ?? "http://localhost:3200", trace: "retain-on-failure" },
  projects: [{ name: "desktop", use: { ...devices["Desktop Chrome"], launchOptions } }],
});
