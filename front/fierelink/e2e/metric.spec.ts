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
  const drag = async (item: import("@playwright/test").Locator) => {
    const b = (await item.boundingBox())!;
    const x = b.x + b.width / 2,
      y = b.y + b.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 36, y + 12, { steps: 10 });
    await expect.poll(async () => (await item.boundingBox())!.x - b.x).toBeCloseTo(36, -1);
    await page.mouse.up();
    await expect.poll(async () => (await item.boundingBox())!.x - b.x).toBeCloseTo(36, -1);
  };
  await drag(plane.locator("path[data-id]").first());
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
  await drag(plane.locator("path[data-id]").last());
  await expect(angle).toHaveValue("37,00");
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
  await button("Créer une rangée").click();
  const row = page.getByRole("dialog", { name: "Créer une rangée", exact: true });
  await row.getByLabel("Nombre total de stands").fill("15");
  await row.getByLabel("Espacement (cm)").fill("50");
  await expect(row.getByText("44,50 m")).toBeVisible();
  await page.screenshot({ path: info.outputPath("row.png") });
  await row.getByRole("button", { name: "Créer une rangée" }).click();
  await expect(dialog.getByRole("button", { name: /^A15 / })).toBeVisible();
  await button("Enregistrer").click();
  await expect(dialog.getByText(/Enregistré ·/)).toBeVisible();
  await page.reload();
  await expect(dialog.getByRole("button", { name: /^A15 / })).toBeVisible();
  await dialog.getByRole("button", { name: new RegExp("^" + number + " ") }).click();
  await expect(dialog.getByLabel("Rotation (°)")).toHaveValue("37,00");
  await expect(dialog.getByText("2,50 m²", { exact: true })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: info.outputPath("phone.png") });
  await expectAccessible(page);
  await button("Créer une rangée").click();
  await row.getByRole("button", { name: "Vers la gauche" }).click();
  await row.getByText("Numérotation des copies").click();
  await page.screenshot({ path: info.outputPath("row-phone.png") });
  await expectAccessible(page);
  await row.getByRole("button", { name: "Annuler" }).click();
  await button("Retour au plan simple").click();
  await expect(dialog).toHaveCount(0);
  const link = page.getByRole("link", { name: /Ouvrir le plan métrique/ });
  await expect(link).toBeVisible();
  expect(new URL(page.url()).searchParams.has("atelier")).toBe(false);
  await link.click();
  await expect(dialog.getByRole("button", { name: new RegExp("^" + number + " ") })).toBeVisible();
});

test("simple map: drag zone and stand markers into their edit forms", async ({ page }) => {
  const url = process.env.E2E_METRIC_URL;
  test.skip(
    !process.env.E2E_DRAG_FIXTURE || !url || !/^http:\/\/(127\.0\.0\.1|localhost):/.test(url),
    "Local site with Zone drag and D99",
  );
  await page.goto(url!.replace("?atelier=", "?site="));
  for (const [label, idx] of [
    ["D99", 1],
    ["Zone drag", 0],
  ] as const) {
    await page.getByRole("button", { name: "Consulter", exact: true }).click();
    const marker = page.locator(`.leaflet-marker-icon[title^="${label}"]`);
    await marker.hover();
    const b = (await marker.boundingBox())!;
    await page.mouse.move(b.x + 14, b.y + 12);
    await page.mouse.down();
    await page.mouse.move(b.x + 54, b.y + 24, { steps: 10 });
    await page.mouse.up();
    const input = page.locator('input[name="map_geometry"]').nth(idx);
    await expect(input).not.toHaveValue("");
    const g = JSON.parse(await input.inputValue());
    if (idx) expect(g.lng).toBeGreaterThan(9.0322);
    else expect(g.bounds[0][1]).toBeGreaterThan(9.0312);
  }
});
