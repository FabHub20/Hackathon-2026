import type { Page } from "@playwright/test";

import { expect, expectAccessible, FAIR_SLUG, test } from "./support/fixtures";

/** Skips or confirms every remaining question, up to the last one. */
async function goToLastQuestion(page: Page) {
  const send = page.getByRole("button", { name: "Envoyer mes réponses" });
  for (let step = 0; step < 30 && !(await send.isVisible()); step += 1) {
    await page.getByRole("button", { name: /Passer cette question|Question suivante/ }).click();
  }
  await expect(send).toBeVisible();
}

test.describe("visitor survey", () => {
  test("one question per screen, back and forth, then thanks @phone", async ({ page }) => {
    await page.goto(`/fr/surveys/${FAIR_SLUG}`);
    await page.getByRole("button", { name: "Commencer" }).click();
    await expect(page.getByText(/Question 1 sur \d+/)).toBeVisible();
    // The question title takes the focus, so screen readers read it first.
    await expect(page.getByRole("heading", { name: /Quel âge avez-vous/ })).toBeFocused();
    await expectAccessible(page);

    await page.getByLabel("De 26 à 40 ans").check();
    await page.getByRole("button", { name: "Question suivante" }).click();
    await expect(page.getByText(/Question 2 sur \d+/)).toBeVisible();
    await page.getByRole("button", { name: "Question précédente" }).click();
    await expect(page.getByLabel("De 26 à 40 ans")).toBeChecked();

    await goToLastQuestion(page);
    await page.getByRole("button", { name: "Envoyer mes réponses" }).click();
    await expect(page.getByText("Merci pour vos réponses !")).toBeVisible();

    // The browser remembers the date only, to avoid a second answer by mistake.
    await page.reload();
    await expect(page.getByText("Vous avez déjà répondu")).toBeVisible();
  });

  test("on a volunteer's tablet, answers wait offline and leave when the network is back", async ({ page, context }) => {
    await page.goto(`/fr/surveys/${FAIR_SLUG}?channel=volunteer_tablet`);
    await page.getByRole("button", { name: "Commencer" }).click();
    await goToLastQuestion(page);

    await context.setOffline(true);
    await page.getByRole("button", { name: "Envoyer mes réponses" }).click();
    await expect(page.getByText(/la réponse est gardée sur cette tablette/)).toBeVisible();
    await expect(page.getByText("1 réponse(s) en attente d'envoi sur cette tablette.")).toBeVisible();

    // The next visitor can start at once, still offline.
    await page.getByRole("button", { name: "Nouvelle réponse (autre personne)" }).click();
    await expect(page.getByRole("button", { name: "Commencer" })).toBeVisible();

    await context.setOffline(false);
    // Sent when the "online" event fires (or at the next page load); the queue is then empty.
    // `next dev` reloads the page when its connection returns: a read during it is retried.
    await expect
      .poll(() =>
        page
          .evaluate((slug) => localStorage.getItem(`fierelink:survey-queue:${slug}`), FAIR_SLUG)
          .catch(() => "reloading"),
      )
      .toBeNull();
  });
});
