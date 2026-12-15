import { linkFromEmail, onBaseUrl } from "./support/mailpit";
import { expect, expectAccessible, FAIR_SLUG, fakeEmail, test } from "./support/fixtures";

// The smallest file the API accepts as a PDF.
const PDF = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");

test.describe("exhibitor registration", () => {
  test("a refused form keeps what was typed and points at the fields @phone", async ({ page }) => {
    await page.goto(`/fr/fairs/${FAIR_SLUG}/register`);
    await page.getByLabel("Nom de l'entreprise ou de l'exploitation").fill("Atelier Fictif");
    await page.getByRole("button", { name: "Envoyer mon inscription" }).click();

    const summary = page.getByRole("alert").filter({ hasText: "Le formulaire contient des erreurs" });
    await expect(summary).toBeFocused();
    await expect(page.getByLabel("Nom de l'entreprise ou de l'exploitation")).toHaveValue("Atelier Fictif");
    // Each error in the summary is a link that moves the focus to its field.
    await summary.getByRole("link").first().click();
    await expect(page.locator(":focus")).toHaveAttribute("aria-invalid", "true");
  });

  test("registers, opens the personal link from the e-mail and uploads a document @phone", async ({ page }) => {
    const email = fakeEmail("exposant");
    await page.goto(`/fr/fairs/${FAIR_SLUG}/register`);
    await expectAccessible(page);

    await page.getByLabel("Nom de l'entreprise ou de l'exploitation").fill("Atelier Fictif du Test");
    await page.getByLabel("Adresse e-mail").fill(email);
    await page.getByLabel("Nom et prénom de la personne à contacter").fill("Personne Fictive");
    await page.getByLabel("Domaine d'activité").selectOption({ label: "Artisanat du bois" });
    await page.getByLabel("Longueur de stand souhaitée, en mètres").fill("3");
    await page.getByLabel("J'accepte que mes données soient utilisées").check();
    await page.getByRole("button", { name: "Envoyer mon inscription" }).click();
    await expect(page.getByText("Vérifiez votre boîte e-mail")).toBeVisible();

    const link = await linkFromEmail(email);
    await page.goto(onBaseUrl(link));
    await expect(page.getByRole("heading", { level: 1, name: "Mon dossier d'exposant" })).toBeVisible();
    // The token is read from the fragment, then removed from the address bar.
    await expect.poll(() => new URL(page.url()).hash).toBe("");
    await expectAccessible(page);

    const documentType = page.getByLabel("Document", { exact: true });
    await documentType.selectOption({ index: 0 });
    await page.getByLabel("Fichier").setInputFiles({ name: "attestation.pdf", mimeType: "application/pdf", buffer: PDF });
    await page.getByRole("button", { name: "Envoyer le document" }).click();
    await expect(page.getByText("Le document a bien été envoyé.")).toBeVisible();
  });
});
