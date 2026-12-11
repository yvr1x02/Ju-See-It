import { expect, test } from "@playwright/test";

test.describe("first visit", () => {
  test.use({ locale: "pl-PL" });

  test("/ goes to the browser's language", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/pl$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "pl");
  });
});

test.describe("unsupported browser language", () => {
  test.use({ locale: "fr-FR" });

  test("/ goes to Italian", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/it$/);
  });
});

test("the switcher changes language on the same page and remembers it", async ({ page }) => {
  await page.goto("/it");
  const switcher = page.getByRole("navigation", { name: "Lingua" });
  await expect(switcher.getByRole("link", { name: "it Italiano" })).toHaveAttribute("aria-current", "true");

  await switcher.getByRole("link", { name: "es Español" }).click();
  await expect(page).toHaveURL(/\/es$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("¿Dónde la veo esta noche?");

  await page.goto("/");
  await expect(page).toHaveURL(/\/es$/);
});

test("TMDB data arrives in the interface language", async ({ page }) => {
  await page.goto("/pl");
  await expect(page.getByRole("heading", { name: "Gatunki" })).toBeVisible();
  await expect(page.getByText("4 gatunki z TMDB")).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "Dramat" })).toBeVisible();

  await page.goto("/it");
  await expect(page.getByRole("listitem").filter({ hasText: "Fantascienza" })).toBeVisible();
});

test("every page shows the TMDB and JustWatch attributions", async ({ page }) => {
  for (const path of ["/it", "/en", "/pl", "/es"]) {
    await page.goto(path);
    const footer = page.getByRole("contentinfo");
    await expect(footer).toContainText("This product uses the TMDB API but is not endorsed or certified by TMDB.");
    await expect(footer.getByRole("link", { name: /JustWatch/ })).toBeVisible();
  }
});
