import { expect, test, type Page } from "@playwright/test";

const studioNav = "Navigation de l’administration";

async function expectNoPageOverflow(page: Page) {
  await expect.poll(() => page.evaluate(() => {
    const viewport = document.documentElement.clientWidth;
    const width = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth);
    return width <= viewport + 1 ? [] : Array.from(document.querySelectorAll("body *"))
      .filter(el => el.getBoundingClientRect().right > viewport + 1)
      .slice(0, 10)
      .map(el => `${el.tagName}.${String(el.className)} (+${Math.round(el.getBoundingClientRect().right - viewport)}px)`);
  })).toEqual([]);
}

test("administration Sempra: navigation et galeries utilisables sur téléphone", async ({ page }, testInfo) => {
  test.setTimeout(60_000);
  const marker = `${testInfo.project.name.toLowerCase().replace(/[^a-z]/g, "")}${testInfo.retry}`;
  const sampleName = `Élodie & Gaël - Atelier mobile ${marker}`;
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/admin");
  await expect(page.getByRole("navigation", { name: studioNav })).toHaveCount(0);
  await page.getByLabel("Mot de passe").fill("e2e_password");
  await page.getByRole("button", { name: "Se connecter", exact: true }).click();

  await expect(page.getByRole("heading", { name: "Administration Sempra", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Clients & projets", exact: true })).toBeVisible();
  await expectNoPageOverflow(page);
  await page.getByRole("link", { name: "Créer une galerie", exact: true }).click();

  await expect(page.getByRole("heading", { name: "Nouvelle galerie client", exact: true })).toBeVisible();
  await page.getByLabel("Noms des mariés").fill(sampleName);
  await page.getByLabel("Date du mariage").fill("2027-07-14");
  await page.getByRole("button", { name: "Créer la galerie", exact: true }).click();

  await expect(page.getByRole("heading", { name: sampleName, exact: true })).toBeVisible();
  await expectNoPageOverflow(page);
  await page.getByRole("navigation", { name: "Accès rapide dans la galerie" }).getByRole("link", { name: "Codes d’accès" }).click();
  await expect(page).toHaveURL(/#galerie-acces$/);

  const nav = page.getByRole("navigation", { name: studioNav });
  await expect(nav.getByRole("link", { name: "Galeries", exact: true })).toHaveAttribute("aria-current", "page");
  await nav.getByRole("link", { name: "Galeries", exact: true }).click();
  const search = page.getByRole("searchbox", { name: "Rechercher une galerie" });
  await expect(search).toBeVisible();
  await expect(page.locator('body[data-hydrated="true"]')).toBeAttached();
  await search.fill(`gael elodie ${marker}`);
  await expect(page.getByRole("list", { name: "Galeries clients" }).getByRole("listitem")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Toutes", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Publiées", exact: true }).click();
  await expect(page.getByText("Aucune galerie ne correspond.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Brouillons", exact: true }).click();
  await expect(page.getByRole("link", { name: "Modifier", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: /Voir côté client/ })).toHaveAttribute("href", /^\/fr\/galerie\//);
  await expect(page.locator("[style]")).toHaveCount(0);
  await expectNoPageOverflow(page);
  await page.setViewportSize({ width: 320, height: 720 });
  await expectNoPageOverflow(page);

  await nav.getByRole("link", { name: "Visios", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Rendez-vous visio", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Paramètres & Dates bloquées" }).click();
  await expect(page.getByRole("button", { name: "Paramètres & Dates bloquées" })).toHaveAttribute("aria-pressed", "true");
  await expectNoPageOverflow(page);
});

test("les éditeurs restent dans la largeur de l’écran", async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/admin");
  await page.getByLabel("Mot de passe").fill("e2e_password");
  await page.getByRole("button", { name: "Se connecter", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Administration Sempra", exact: true })).toBeVisible();

  for (const route of ["home", "about", "contact", "pricing", "settings", "portfolio", "portfolio/watermark", "legal", "data-retention"]) {
    await test.step(`/admin/${route} à 320 px`, async () => {
      const response = await page.goto(`/admin/${route}`);
      expect(response?.status()).toBe(200);
      await expect(page.getByRole("navigation", { name: studioNav })).toBeVisible();
      await expectNoPageOverflow(page);
    });
  }
});
