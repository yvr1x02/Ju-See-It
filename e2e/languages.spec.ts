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
  const button = page.getByRole("button", { name: "it Lingua: Italiano" });
  await expect(button).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByRole("link", { name: "Español" })).toBeHidden();

  await button.click();
  await expect(button).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("link", { name: "Italiano" })).toHaveAttribute("aria-current", "true");

  // Esc closes the menu and gives the focus back to the button.
  await page.keyboard.press("Escape");
  await expect(button).toHaveAttribute("aria-expanded", "false");
  await expect(button).toBeFocused();

  await page.keyboard.press("Enter");
  await page.getByRole("link", { name: "Español" }).click();
  await expect(page).toHaveURL(/\/es$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(page.getByRole("button", { name: "es Idioma: Español" })).toBeVisible();

  await page.goto("/");
  await expect(page).toHaveURL(/\/es$/);
});

test("TMDB data arrives in the interface language", async ({ page }) => {
  await page.goto("/pl/search");
  await expect(page.getByRole("heading", { name: "Przeglądaj według gatunku" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Dramat" })).toBeVisible();

  await page.goto("/it/search");
  await expect(page.getByRole("link", { name: "Fantascienza" })).toBeVisible();
});

test("the TMDB and JustWatch credits are in the Preferences, with no footer", async ({ page }) => {
  await page.goto("/it");
  await expect(page.getByRole("contentinfo")).toHaveCount(0);
  for (const path of ["/it/settings", "/en/settings", "/pl/settings", "/es/settings"]) {
    await page.goto(path);
    const credits = page.locator("section", { has: page.locator("#credits-title") });
    await expect(credits).toContainText("This product uses the TMDB API but is not endorsed or certified by TMDB.");
    await expect(credits.getByRole("link", { name: /JustWatch/ })).toBeVisible();
  }
});

test.describe("greeting in the evening, in the browser's time zone", () => {
  test.use({ timezoneId: "Europe/Rome" });

  test("follows the hour of the day", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-11T19:30:00+01:00"));
    await page.goto("/it");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Buonasera");
    await page.goto("/pl");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Dobry wieczór");
  });
});

test.describe("greeting in the morning, in another time zone", () => {
  test.use({ timezoneId: "America/New_York" });

  test("uses the visitor's hour, not the server's", async ({ page }) => {
    // 14:30 in Rome is 8:30 in New York.
    await page.clock.setFixedTime(new Date("2026-12-11T14:30:00+01:00"));
    await page.goto("/es");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Buenos días");
    await page.goto("/en");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Good morning");
  });
});
