import { ADMIN_STATE, adminCredentials, expect, expectAccessible, test } from "./support/fixtures";

const ORGANIZATION = process.env.E2E_ORGANIZATION ?? "A Leva";
const PDF = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");

test.describe("organizer screens", () => {
  test.use({ storageState: ADMIN_STATE });

  test.beforeEach(async ({ page }) => {
    await page.goto("/fr/dashboard");
    await page.getByRole("link", { name: "Administration de la plateforme" }).click();
    await page.getByRole("link", { name: `Gérer l'association ${ORGANIZATION}` }).click();
  });

  test("a supplier is added, edited, then deleted after confirmation", async ({ page }) => {
    const name = `Fournisseur Fictif ${Date.now()}`;
    await page.getByRole("navigation", { name: "Rubriques de l'association" }).getByRole("link", { name: "Fournisseurs" }).click();
    await expectAccessible(page);

    await page.getByLabel("Nom du fournisseur").fill(name);
    await page.getByLabel("Catégorie").selectOption({ label: "Location de chapiteaux" });
    await page.getByRole("button", { name: "Ajouter un fournisseur" }).click();
    await expect(page.getByText("Le fournisseur est enregistré.")).toBeVisible();
    await expect(page.getByRole("heading", { name })).toBeVisible();

    await page.getByRole("button", { name: `Modifier ${name}` }).click();
    await expect(page.getByRole("heading", { name: `Modifier ${name}` })).toBeFocused();
    await page.getByLabel("Personne à contacter").fill("Contact Fictif");
    await page.getByRole("button", { name: "Enregistrer" }).click();
    await expect(page.getByText("Contact Fictif")).toBeVisible();

    await page.getByRole("button", { name: `Supprimer : ${name}` }).click();
    await expect(page.getByText(`Supprimer « ${name} » ?`)).toBeFocused();
    await page.getByRole("button", { name: "Oui, supprimer" }).click();
    await expect(page.getByRole("heading", { name })).toHaveCount(0);
  });

  test("an order gets lines, a quote, and shows up in the grant report", async ({ page }) => {
    const title = `Chapiteau fictif ${Date.now()}`;
    // The admin opens the fair from the list of every fair, member or not.
    await page.getByRole("link", { name: "Retour au tableau de bord" }).click();
    await page.getByRole("link", { name: "Administration de la plateforme" }).click();
    await page.getByRole("link", { name: "Toutes les foires" }).click();
    await page.getByRole("table").getByRole("link", { name: /Festa di u Legnu/ }).first().click();
    await page.getByRole("link", { name: "Commandes" }).click();

    await page.getByLabel("Ce qui est commandé").fill(title);
    await page.getByLabel("Catégorie").selectOption({ label: "Location de chapiteaux" });
    await page.getByRole("button", { name: "Créer la commande" }).click();
    await expect(page.getByRole("heading", { level: 2, name: title })).toBeVisible();
    await expectAccessible(page);

    await page.getByLabel("Article").fill("Chapiteau 10 × 20 m");
    await page.getByLabel("Quantité").fill("2");
    await page.getByLabel("Prix unitaire").fill("450");
    await page.getByRole("button", { name: "Ajouter une ligne" }).click();
    await expect(page.getByText(/Total des lignes : 900,00/)).toBeVisible();

    await page.getByLabel("Type de document").selectOption({ label: "Devis" });
    await page.getByLabel("Fichier").setInputFiles({ name: "devis.pdf", mimeType: "application/pdf", buffer: PDF });
    await page.getByRole("button", { name: "Envoyer le document" }).click();
    await expect(page.getByRole("link", { name: "Télécharger : Devis" })).toBeVisible();

    await page.getByRole("link", { name: "Bilan et budget" }).click();
    await expect(page.getByRole("heading", { name: /Bilan de/ })).toBeVisible();
    await expect(page.getByRole("table", { name: "Dépenses" })).toContainText("Location de chapiteaux");
    await expectAccessible(page);
  });

  test("the platform admin finds an account and every fair", async ({ page }) => {
    await page.getByRole("link", { name: "Retour au tableau de bord" }).click();
    await page.getByRole("link", { name: "Administration de la plateforme" }).click();
    await page.getByRole("link", { name: "Comptes" }).click();
    await page.getByLabel("Rechercher un compte").fill(adminCredentials().email.split("@")[0]);
    await page.getByRole("button", { name: "Rechercher" }).click();
    await expect(page.getByRole("status").filter({ hasText: /compte\(s\) pour/ })).toBeVisible();
    await expectAccessible(page);

    await page.getByRole("link", { name: "Toutes les foires" }).click();
    await expect(page.getByRole("table", { name: "Toutes les foires" })).toContainText(ORGANIZATION);
  });
});
