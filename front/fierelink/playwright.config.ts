import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests run against a running stack: the front (E2E_BASE_URL), the API it calls,
 * and Mailpit (MAILPIT_URL) which catches the e-mails. Locally: `docker compose up`, then
 * `npm run e2e`. In CI the workflow starts them. Only fictitious data is ever typed in.
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    locale: "fr-FR",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/, use: { ...devices["Desktop Chrome"] } },
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, dependencies: ["setup"] },
    // Phone width: the layout must stay usable without horizontal scrolling.
    { name: "phone", use: { ...devices["Pixel 7"] }, grep: /@phone/, dependencies: ["setup"] },
  ],
});
