import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// A first visit: no "welcomed" cookie.
test.use({ storageState: { cookies: [], origins: [] } });

// An ordinary day: on 24 and 25 December the Christmas lily would come first.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 23, 12, 0));
});

test("the splash shows the logo at opening, then leaves the page free", async ({ page }) => {
  await page.goto("/it");
  const splash = page.locator(".splash");
  await expect(splash).toBeAttached();
  await expect(splash).toBeHidden();
  // Only at the start: not on a reload, nor in another tab of the same session.
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-splash", "off");
  const other = await page.context().newPage();
  await other.goto("/it/search");
  await expect(other.locator("html")).toHaveAttribute("data-splash", "off");
});

test("the lily greets the first visit only once, and passes axe", async ({ page }) => {
  await page.goto("/it");
  const dialog = page.getByRole("dialog", { name: "gnam gnam" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("heading", { name: "gnam gnam" })).toBeFocused();
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
  await dialog.getByRole("button", { name: "Chiudi" }).click();
  await expect(dialog).toBeHidden();
  await page.reload();
  await page.waitForTimeout(1600);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("Esc closes the lily too, in every language", async ({ page }) => {
  await page.goto("/pl");
  const dialog = page.getByRole("dialog", { name: "gnam gnam" });
  await expect(dialog.getByRole("button", { name: "Zamknij" })).toBeVisible();
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  const cookies = await page.context().cookies();
  expect(cookies.find((cookie) => cookie.name === "welcomed")?.value).toBe("1");
});

test("on 24 December the lily comes back in the snow, once", async ({ page, context }) => {
  await context.addCookies([{ name: "welcomed", value: "1", url: "http://localhost:3100" }]);
  await page.clock.setFixedTime(new Date(2026, 11, 23, 12, 0));
  await page.goto("/it");
  await page.waitForTimeout(1600);
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // Left open overnight: it arrives when the app comes back to the front.
  await page.clock.setFixedTime(new Date(2026, 11, 24, 9, 0));
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  const dialog = page.getByRole("dialog", { name: "Buon Natale Bedda <3" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAttribute("data-lily", "christmas");
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
  await dialog.getByRole("button", { name: "Chiudi" }).click();
  await expect(dialog).toBeHidden();
  await page.reload();
  await page.waitForTimeout(1600);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("#natale shows the Christmas lily on any day, without marking it as seen", async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 23, 12, 0));
  await page.goto("/it#natale");
  const dialog = page.getByRole("dialog", { name: "Buon Natale Bedda <3" });
  await expect(dialog).toHaveAttribute("data-lily", "christmas");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  const cookies = await page.context().cookies();
  expect(cookies.find((cookie) => cookie.name === "christmas")).toBeUndefined();
  await page.reload();
  await expect(dialog).toBeVisible();
});
