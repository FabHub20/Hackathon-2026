import { linkFromEmail, onBaseUrl } from "./support/mailpit";
import { ADMIN_STATE, expect, expectAccessible, fakeEmail, login, test } from "./support/fixtures";

const ORGANIZATION = process.env.E2E_ORGANIZATION ?? "A Leva";

test.use({ storageState: ADMIN_STATE });

test("an invited organizer creates an account, then logs in again", async ({ page, browser }) => {
  // Two browsers, an e-mail to wait for and three pages to open: the longest scenario.
  test.slow();
  const email = fakeEmail("organisateur");
  const password = "une phrase de passe fictive";

  await page.goto("/fr/dashboard");
  await page.getByRole("link", { name: "Administration de la plateforme" }).click();
  await page.getByRole("link", { name: `Gérer l'association ${ORGANIZATION}` }).click();
  await page.getByRole("navigation", { name: "Rubriques de l'association" }).getByRole("link", { name: "Membres" }).click();
  await expectAccessible(page);

  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Rôle de la personne invitée").selectOption({ label: "Organisateur" });
  await page.getByRole("button", { name: "Créer l'invitation" }).click();
  await expect(page.getByText("L'invitation a été créée.")).toBeVisible();
  await expect(page.getByRole("table", { name: "Invitations" })).toContainText(email);

  // The invited person has no session: a fresh browser, as on their own computer.
  const guest = await browser.newContext({ locale: "fr-FR", storageState: { cookies: [], origins: [] } });
  const invited = await guest.newPage();
  await invited.goto(onBaseUrl(await linkFromEmail(email)));
  await expect(invited.getByRole("heading", { name: "Rejoindre une association" })).toBeVisible();
  await invited.getByLabel("Nom et prénom").fill("Organisatrice Fictive");
  await invited.getByLabel("Mot de passe", { exact: true }).fill(password);
  await invited.getByLabel("Confirmez le mot de passe").fill(password);
  await invited.getByLabel("J'accepte que mes données soient utilisées").check();
  await invited.getByRole("button", { name: "Créer mon compte" }).click();
  await expect(invited.getByRole("heading", { level: 1, name: "Tableau de bord" })).toBeVisible();
  await expect(invited.getByRole("heading", { name: ORGANIZATION })).toBeVisible();

  await invited.getByRole("button", { name: "Se déconnecter" }).click();
  await login(invited, email, password);
  await expect(invited.getByRole("heading", { name: ORGANIZATION })).toBeVisible();
  await guest.close();
});
