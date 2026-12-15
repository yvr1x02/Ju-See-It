import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// Every page passes axe (WCAG 2.2 AA), in Italian and in Polish, whose long words test the layout (MILESTONES).
const pages = [
  "/it",
  "/pl",
  "/it/pagina-che-non-esiste",
  "/it/movie/101",
  "/pl/movie/101",
  "/it/person/201",
  "/pl/person/202",
  "/it/search?q=stella",
  "/pl/search?director=valli",
  "/it/settings",
  "/pl/settings",
  "/it/list",
  "/pl/list",
  "/it/tonight?time=long&seed=3",
  "/it/releases",
  "/it/stats",
  "/pl/releases",
  "/pl/stats",
  "/pl/tonight",
  "/it/swipe",
  "/pl/swipe",
];
const widths = [1280, 390, 320];

for (const path of pages) {
  for (const width of widths) {
    test(`${path} at ${width}px passes axe`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(path);
      // Also with the language menu open, so its links are checked too. On the phone it is only in Preferences.
      const language = page.getByRole("button", { name: /^\w\w (Lingua|Język)/ }).filter({ visible: true });
      if (await language.count()) await language.first().click();
      let results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(results.violations).toEqual([]);
      await page.keyboard.press("Escape");
      // And the quick search dialog with results.
      await page.keyboard.press("Control+k");
      await page.getByRole("dialog").getByRole("combobox").fill("ruiz");
      await expect(page.getByRole("option").first()).toBeVisible();
      results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(results.violations).toEqual([]);
    });

    test(`${path} at ${width}px does not scroll sideways`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(path);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
}
