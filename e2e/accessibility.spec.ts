import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// Every page passes axe (WCAG 2.2 AA), in Italian and in Polish, whose long words test the layout (MILESTONES).
const pages = ["/it", "/pl", "/it/pagina-che-non-esiste"];
const widths = [1280, 320];

for (const path of pages) {
  for (const width of widths) {
    test(`${path} at ${width}px passes axe`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(path);
      // Also with the language menu open, so its links are checked too.
      await page.getByRole("button", { name: /^\w\w (Lingua|Język)/ }).click();
      const results = await new AxeBuilder({ page })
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
