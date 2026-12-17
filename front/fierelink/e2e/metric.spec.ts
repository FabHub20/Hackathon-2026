import { test, expect, ADMIN_STATE, expectAccessible } from "./support/fixtures";

test.use({ storageState: ADMIN_STATE });
test("metric draft: draw, rotate, measure and reopen on a dedicated pilot site", async ({ page }, info) => {
  const url = process.env.E2E_METRIC_URL;
  test.skip(!url || !/^http:\/\/(127\.0\.0\.1|localhost):/.test(url), "Local pilot only");
  await page.goto(url!);
  const dialog = page.getByRole("dialog", { name: "Plan métrique" });
  await expect(dialog).toBeVisible();
  const button = (name: string) => dialog.getByRole("button", { name, exact: true });
  const plane = dialog.getByRole("application");
  await expect(plane).toBeVisible();
  await page.screenshot({ path: info.outputPath("initial.png") });
  await button("Plan 2D").click();
  await expect(button("Stand")).toBeDisabled();
  {
    await dialog.getByRole("navigation").getByRole("button", { name: "Périmètre" }).click();
    const b = (await plane.boundingBox())!;
    for (const [x, y] of [
      [0.25, 0.25],
      [0.7, 0.25],
      [0.7, 0.75],
      [0.25, 0.75],
    ])
      await plane.click({ position: { x: b.width * x, y: b.height * y } });
    await button("Fermer le tracé (4)").click();
  }
  await button("Mesurer").click();
  await plane.click({ position: { x: 200, y: 200 } });
  await plane.click({ position: { x: 400, y: 200 } });
  await expect(dialog.locator(".surface").getByText(/\d+,\d+ m$/)).toBeVisible();
  await button("Annuler").click();
  await button("Stand").click();
  await button("Poser au centre").click();
  await expect(dialog.getByText("2,50 m²", { exact: true })).toBeVisible();
  const angle = dialog.getByLabel("Rotation (°)");
  await angle.fill("37");
  await angle.press("Tab");
  const number = await dialog.getByLabel("Numéro", { exact: true }).inputValue();
  await expect(dialog.getByText("2,50 m²", { exact: true })).toBeVisible();
  await page.screenshot({ path: info.outputPath("stand.png") });
  for (const value of ["0,01", "0,02", "0,03"]) {
    await plane.press("ArrowRight");
    await expect(dialog.getByLabel("Est (m)", { exact: true })).toHaveValue(value);
    await expect(dialog.getByText("2,50 m²", { exact: true })).toBeVisible();
    await button("Zoom arrière").click();
  }
  await button("Carte").click();
  await expect(dialog.getByLabel("Largeur (m)")).toHaveValue("2,50");
  await button("Plan 2D").click();
  await button("Retirer du plan").click();
  await expect(button("Conserver")).toBeVisible();
  await page.screenshot({ path: info.outputPath("remove.png") });
  await button("Conserver").click();
  await dialog.locator("header").getByRole("button", { name: "Retour au plan simple" }).click();
  await expect(dialog.getByRole("alertdialog")).toBeVisible();
  await page.screenshot({ path: info.outputPath("exit.png") });
  await button("Continuer").click();
  await button("Enregistrer").click();
  await expect(dialog.getByText(/Enregistré ·/)).toBeVisible();
  await page.reload();
  await dialog.getByRole("button", { name: new RegExp("^" + number + " ") }).click();
  await expect(dialog.getByLabel("Rotation (°)")).toHaveValue("37,00");
  await expect(dialog.getByText("2,50 m²", { exact: true })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: info.outputPath("phone.png") });
  await expectAccessible(page);
  await button("Retour au plan simple").click();
  await expect(dialog).toHaveCount(0);
  const link = page.getByRole("link", { name: /Ouvrir le plan métrique/ });
  await expect(link).toBeVisible();
  expect(new URL(page.url()).searchParams.has("atelier")).toBe(false);
  await link.click();
  await expect(dialog.getByRole("button", { name: new RegExp("^" + number + " ") })).toBeVisible();
});
