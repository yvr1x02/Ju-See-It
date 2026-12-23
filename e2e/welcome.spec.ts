import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// A first visit: no "welcomed" cookie.
test.use({ storageState: { cookies: [], origins: [] } });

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

test("the lily comes back once in the snow, also after the first one", async ({ page, context }) => {
  await context.addCookies([{ name: "welcomed", value: "1", url: "http://localhost:3100" }]);
  await page.goto("/it");
  const dialog = page.getByRole("dialog", { name: "gnam gnam" });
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

test("#natale shows the Christmas lily again, without marking it as seen", async ({ page }) => {
  await page.goto("/it#natale");
  const dialog = page.getByRole("dialog", { name: "gnam gnam" });
  await expect(dialog).toHaveAttribute("data-lily", "christmas");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  const cookies = await page.context().cookies();
  expect(cookies.find((cookie) => cookie.name === "christmas")).toBeUndefined();
  await page.reload();
  await expect(dialog).toBeVisible();
});
