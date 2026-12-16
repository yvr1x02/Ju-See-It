import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";

// Holding a poster down opens the film's quick actions (movie-link.tsx), on the fake TMDB: each login gets
// Julia's list (watchlist: Il giardino di sale, La stella del mattino).

async function login(page: Page, from = "/it/list") {
  await page.goto(from);
  await page.getByRole("link", { name: "Accedi con TMDB" }).first().click();
  await page.getByRole("link", { name: "Approve" }).click();
}

/** A finger held on the element, through Chromium's own touch events (Playwright's touchscreen only taps). */
async function longPress(page: Page, target: Locator, ms = 700) {
  await target.scrollIntoViewIfNeeded();
  const box = (await target.boundingBox())!;
  const point = { x: box.x + box.width / 2, y: box.y + Math.min(box.height / 2, 80) };
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
  await page.waitForTimeout(ms);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

test("held down in Da vedere, a film is marked seen with its vote without opening its page", async ({ page }) => {
  await login(page);
  await expect(page.getByText("2 film", { exact: true })).toBeVisible();
  await longPress(page, page.getByRole("link", { name: /La stella del mattino/ }));

  const sheet = page.getByRole("dialog", { name: "La stella del mattino" });
  await expect(sheet).toBeVisible();
  await expect(page).toHaveURL(/\/it\/list$/);
  await expect(sheet.getByRole("button", { name: "Da vedere" })).toHaveAttribute("aria-pressed", "true");
  const results = await new AxeBuilder({ page }).include("dialog").analyze();
  expect(results.violations).toEqual([]);

  await sheet.getByLabel("Il tuo voto").selectOption("7");
  await expect(sheet.getByRole("status")).toHaveText("Visto, con voto 7. Tolto dai film da vedere.");
  await sheet.getByRole("button", { name: "Chiudi" }).click();
  await expect(sheet).toHaveCount(0);
  await expect(page.getByText("1 film", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: /La stella del mattino/ })).toHaveCount(0);
});

test("a search result held down goes to Da vedere; a tap still opens the page", async ({ page }) => {
  await login(page);
  await page.goto("/it/search?q=notte");
  const result = page.getByRole("link", { name: /Notte d'ottobre/ }).first();
  await longPress(page, result);
  const sheet = page.getByRole("dialog", { name: "Notte d'ottobre" });
  await sheet.getByRole("button", { name: "Da vedere" }).click();
  await expect(sheet.getByRole("status")).toHaveText("Aggiunto ai film da vedere.");
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);

  await result.tap();
  await expect(page).toHaveURL(/\/it\/movie\/\d+$/);
  await expect(page.getByRole("button", { name: "Da vedere" })).toHaveAttribute("aria-pressed", "true");
});

test("without login the quick actions lead to the login", async ({ page }) => {
  await page.goto("/it");
  const poster = page.getByRole("region", { name: /Nuovi in streaming/ }).getByRole("link").first();
  await longPress(page, poster);
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("link", { name: "Accedi con TMDB" })).toBeVisible();
  await expect(sheet.getByRole("link", { name: "Apri la scheda del film" })).toBeVisible();
  await expect(page).toHaveURL(/\/it$/);
});
