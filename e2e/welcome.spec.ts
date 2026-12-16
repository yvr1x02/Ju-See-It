import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// A first visit: no "welcomed" cookie.
test.use({ storageState: { cookies: [], origins: [] } });

test("the splash shows the logo at opening, then leaves the page free", async ({ page }) => {
  await page.goto("/it");
  const splash = page.locator(".splash");
  await expect(splash).toBeAttached();
  await expect(splash).toBeHidden();
  // A reload in the same tab doesn't show it again.
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-splash", "off");
});

test("the lily greets the first visit only once, and passes axe", async ({ page }) => {
  await page.goto("/it");
  const dialog = page.getByRole("dialog", { name: "Un giglio per te, Julia" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Entra" })).toBeFocused();
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
  await dialog.getByRole("button", { name: "Entra" }).click();
  await expect(dialog).toBeHidden();
  await page.reload();
  await page.waitForTimeout(1600);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("Esc closes the lily too, in every language", async ({ page }) => {
  await page.goto("/pl");
  const dialog = page.getByRole("dialog", { name: "Lilia dla ciebie, Julio" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  const cookies = await page.context().cookies();
  expect(cookies.find((cookie) => cookie.name === "welcomed")?.value).toBe("1");
});
