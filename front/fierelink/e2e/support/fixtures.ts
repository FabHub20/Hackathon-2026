import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test as base } from "@playwright/test";

/** Session of the platform admin, saved once by auth.setup.ts. */
export const ADMIN_STATE = "playwright/.auth/admin.json";

/** The demo fair loaded by `python -m app.cli seed-demo`. */
export const FAIR_SLUG = process.env.E2E_FAIR_SLUG ?? "festa-di-u-legnu-2027";

/** A unique, obviously fictitious address for each run. */
export function fakeEmail(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.org`;
}

/** WCAG 2.1 AA violations on the current page, by rule id, so a failure says what is wrong. */
export async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(
    violations.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).join(", ")}`),
  ).toEqual([]);
}

export async function login(page: Page, email: string, password: string) {
  await page.goto("/fr/login");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe").fill(password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Tableau de bord" })).toBeVisible();
}

export function adminCredentials() {
  const email = process.env.E2E_ADMIN_EMAIL;
  const password = process.env.E2E_ADMIN_PASSWORD;
  if (!email || !password) throw new Error("Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD (a platform admin).");
  return { email, password };
}

export const test = base;
export { expect };
