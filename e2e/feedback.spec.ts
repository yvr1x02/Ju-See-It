import { expect, test } from "@playwright/test";

test.describe("on the phone", () => {
  test.use({ viewport: { width: 390, height: 360 }, hasTouch: true, isMobile: true });

  test("far down a long page, a button goes back to the top", async ({ page }) => {
    await page.goto("/it/releases");
    const button = page.getByRole("button", { name: "Torna su" });
    await expect(button).toHaveCount(0);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await button.click();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await expect(button).toHaveCount(0);
  });

  test("tapping the section you are in goes back to its top", async ({ page }) => {
    await page.goto("/it/releases");
    await page.evaluate(() => window.scrollTo(0, 600));
    await page.getByRole("navigation", { name: "Navigazione principale" }).last().getByRole("link", { name: "Home" }).click();
    await expect(page).toHaveURL(/\/it$/);
    await page.evaluate(() => window.scrollTo(0, 400));
    await page.getByRole("navigation", { name: "Navigazione principale" }).last().getByRole("link", { name: "Home" }).click();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await expect(page).toHaveURL(/\/it$/);
  });

  test("while typing, the bottom bar steps aside for the keyboard", async ({ page }) => {
    await page.goto("/it/search");
    const bar = page.locator("nav.bottom-nav");
    await expect(bar).toBeVisible();
    await page.getByRole("searchbox").first().focus();
    await expect(bar).toBeHidden();
    await page.getByRole("searchbox").first().blur();
    await expect(bar).toBeVisible();
  });
});
