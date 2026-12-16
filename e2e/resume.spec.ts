import { expect, test, type BrowserContext } from "@playwright/test";

// A phone, where pages are long enough to scroll.
test.use({ viewport: { width: 390, height: 700 } });

// Closing the app ends the session: the session cookie of the splash (splash.tsx) goes, the saved ones stay.
async function closeApp(context: BrowserContext) {
  await context.clearCookies({ name: "splashed" });
}

test("reopening the app brings back the last page and the point in it", async ({ page, context }) => {
  await page.goto("/it/releases");
  await page.mouse.wheel(0, 300);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(200);
  const y = await page.evaluate(() => window.scrollY);
  await expect.poll(async () => (await context.cookies()).find((cookie) => cookie.name === "resume")?.value).toContain(`${y}:`);

  await closeApp(context);
  await page.goto("/");
  await expect(page).toHaveURL(/\/it\/releases$/);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(y);
});

test("while the app is open, Home stays Home, and a link opens what it points to", async ({ page, context }) => {
  await page.goto("/it/releases");
  await page.goto("/");
  await expect(page).toHaveURL(/\/it$/);

  await closeApp(context);
  await page.goto("/it/search");
  await expect(page).toHaveURL(/\/it\/search$/);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

test("a tampered cookie never leads off the app", async ({ page, context }) => {
  await context.addCookies([{ name: "resume", value: "0:%2F%2Fexample.com", url: "http://localhost:3100" }]);
  await page.goto("/");
  await expect(page).toHaveURL(/^http:\/\/localhost:3100\/(it|en)$/);
});
