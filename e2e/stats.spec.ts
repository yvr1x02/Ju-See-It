import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// Statistiche (SPEC, section 8), on the fake TMDB. Julia has seen (voted 8) "Notte d'ottobre": 101 minutes,
// Azione and Fantascienza, 1994, directed by Ada Brenner, with Tomás Ruiz. Her watchlist has two films,
// one on Disney Plus and Netflix in Italy; one favourite.
test.describe("stats", () => {
  test("without login: an invitation to sign in", async ({ page }) => {
    await page.goto("/it/stats");
    await expect(page.getByRole("heading", { level: 1, name: "Statistiche" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Accedi con TMDB" }).first()).toHaveAttribute("href", /next=%2Fit%2Fstats/);
  });

  test("with login: the numbers of the seen films", async ({ page }) => {
    await page.goto("/it/list");
    await page.getByRole("link", { name: "Accedi con TMDB" }).first().click();
    await page.getByRole("link", { name: "Approve" }).click();
    await page.getByRole("link", { name: "Le tue statistiche" }).click();
    await expect(page).toHaveURL(/\/it\/stats$/);

    const numbers = page.locator("dl");
    await expect(numbers.getByText("Film visti").locator("..")).toContainText("1");
    await expect(numbers.getByText("Tempo davanti allo schermo").locator("..")).toContainText("1 h 41 min");
    await expect(numbers.getByText("Voto medio").locator("..")).toContainText("8,0");
    await expect(numbers.getByText("Da vedere").locator("..")).toContainText("2");
    await expect(numbers.getByText("Preferiti").locator("..")).toContainText("1");

    const ratings = page.getByRole("region", { name: "I tuoi voti" });
    await expect(ratings.getByRole("link", { name: /Voto 8: 1 film/ })).toHaveAttribute("href", "/it/list?tab=rated&rating=8");
    await expect(page.getByRole("region", { name: "Generi più visti" }).getByRole("link", { name: "Azione" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Decenni" })).toContainText("Anni 1990");
    await expect(page.getByRole("region", { name: "Registi più visti" }).getByRole("link", { name: "Ada Brenner" })).toHaveAttribute("href", "/it/person/203");
    await expect(page.getByRole("region", { name: "Attori più visti" }).getByRole("link", { name: "Tomás Ruiz" })).toBeVisible();

    const platforms = page.getByRole("region", { name: "La tua watchlist per piattaforma" });
    await expect(platforms.getByRole("listitem")).toHaveCount(2);
    await expect(platforms.getByRole("listitem").first()).toContainText("Disney Plus");
    await expect(platforms).toContainText("Dati sulle piattaforme forniti da JustWatch");

    // The page with the numbers passes axe too, on a phone and wide (the accessibility suite sees it without login).
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      expect(results.violations).toEqual([]);
    }
  });
});
