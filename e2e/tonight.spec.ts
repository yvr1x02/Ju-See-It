import { expect, test, type Page } from "@playwright/test";

// "Cosa guardo stasera?" and "A caso" (SPEC, section 9), on the fake TMDB.
// Demo list: Notte d'ottobre (101 min, free on Rakuten TV), La stella del mattino (118 min, Netflix, Disney Plus).
// Julia's watchlist: Il giardino di sale (95 min, nowhere), La stella del mattino.

const suggestions = (page: Page) => page.getByRole("region", { name: /^Per / });

test.describe("without login, on the demo list", () => {
  test("suggests films that fit the time, each with its reason", async ({ page }) => {
    await page.goto("/it/tonight");
    await expect(page.getByText("Stai usando la lista dimostrativa.")).toBeVisible();
    await expect(page.getByRole("radio", { name: "2 ore", exact: true })).toBeChecked();
    const region = suggestions(page);
    await expect(region.getByRole("heading")).toHaveText("Per 2 ore");
    await expect(region.getByText("Gratis su Rakuten TV, 1 h 41 min").first()).toBeVisible();
    await expect(region.getByText("Tra i primi che hai messo in watchlist, 1 h 58 min").first()).toBeVisible();
  });

  test("with less time, offers a longer one", async ({ page }) => {
    await page.goto("/it/tonight?time=90");
    await expect(page.getByText("Niente nella tua watchlist sta in 1 ora e mezza con questi filtri.")).toBeVisible();
    await page.getByRole("link", { name: "Prova con 2 ore", exact: true }).click();
    await expect(page.getByRole("radio", { name: "2 ore", exact: true })).toBeChecked();
  });

  test("draws a random film among the chosen genres, the same for the same draw", async ({ page }) => {
    await page.goto("/it/tonight");
    // Genres are folded away until needed.
    await expect(page.getByRole("checkbox", { name: "Dramma" })).toBeHidden();
    await page.locator("summary", { hasText: "Generi" }).click();
    await page.getByRole("checkbox", { name: "Dramma" }).check();
    await page.getByRole("radio", { name: "Serata intera" }).check();
    await page.getByLabel("Film a caso da").selectOption({ label: "Solo la mia lista" });
    await page.getByRole("button", { name: "Un film a caso" }).click();
    await expect(page).toHaveURL(/seed=\d+/);
    const draw = page.getByRole("region", { name: "Estratto a caso" });
    await expect(draw.getByText("L'unico film adatto della tua lista.")).toBeVisible();
    await expect(draw.getByRole("link", { name: /La stella del mattino/ })).toBeVisible();
    await expect(draw.getByRole("link", { name: "Un altro" })).toHaveAttribute("href", /seed=\d+/);
  });

  test("when the list has nothing, draws from TMDB", async ({ page }) => {
    await page.goto("/it/tonight?time=90&genre=2&seed=7&source=list");
    const draw = page.getByRole("region", { name: "Estratto a caso" });
    await expect(draw.getByText("Nessun film adatto nella tua lista: estratto tra 1 film noti di TMDB.")).toBeVisible();
    await expect(draw.getByRole("link", { name: /Tutti a tavola/ })).toBeVisible();
  });

  test("by default draws from the list and TMDB together, and never a film drawn before", async ({ page }) => {
    // Drama for a whole evening: La stella del mattino (list) and the drama films of the fake TMDB.
    await page.goto("/it/tonight?time=long&genre=3&seed=11");
    const draw = page.getByRole("region", { name: "Estratto a caso" });
    await expect(draw.getByText(/dalla tua lista e da TMDB/)).toBeVisible();
    const card = draw.getByRole("listitem").getByRole("link").first();
    const drawn = [await card.getAttribute("href")];
    // Three films fit: "Un altro" twice draws the other two, never one already drawn.
    for (let step = 0; step < 2; step += 1) {
      const url = page.url();
      await draw.getByRole("link", { name: "Un altro" }).click();
      await expect(page).not.toHaveURL(url);
      await expect(page).toHaveURL(/seen=\d+/);
      const href = await card.getAttribute("href");
      expect(drawn).not.toContain(href);
      drawn.push(href);
    }
    // All drawn: the main button brings back the one drawn longest ago.
    const url = page.url();
    await page.getByRole("button", { name: "Un film a caso" }).click();
    await expect(page).not.toHaveURL(url);
    await expect(card).toHaveAttribute("href", drawn[0]!);
  });
});

test.describe("genres", () => {
  test("count only the film's main genre", async ({ page }) => {
    // Notte d'ottobre has genres 1 (main) and 4: it is drawn for 1, not for 4.
    await page.goto("/it/tonight?time=long&genre=1&seed=5");
    const draw = page.getByRole("region", { name: "Estratto a caso" });
    await expect(draw.getByRole("link", { name: /Notte d'ottobre/ })).toBeVisible();
    await page.goto("/it/tonight?time=long&genre=4&seed=5");
    await expect(draw.getByText("Nessun film adatto, neanche su TMDB. Prova con meno filtri.")).toBeVisible();
  });
});

test.describe("psychological", () => {
  test("is a genre of the draw, matched through TMDB's keywords", async ({ page }) => {
    // Only Notte d'ottobre (demo list) has "psychological thriller".
    await page.goto("/it/tonight?time=long&genre=psychological&seed=5&source=list");
    await expect(page.locator("summary", { hasText: "Generi" })).toContainText("1 scelto");
    await expect(page.getByRole("checkbox", { name: "Psicologico" })).toBeChecked();
    const draw = page.getByRole("region", { name: "Estratto a caso" });
    await expect(draw.getByRole("link", { name: /Notte d'ottobre/ })).toBeVisible();
  });
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("lands on the drawn film and draws another without scrolling back up", async ({ page }) => {
    await page.goto("/it/tonight?genre=3");
    await expect(page.locator("summary", { hasText: "Generi" })).toContainText("1 scelto");
    await page.getByRole("radio", { name: "Serata intera" }).check();
    await page.getByRole("button", { name: "Un film a caso" }).click();
    await expect(page).toHaveURL(/seed=\d+.*#results$/);
    const draw = page.getByRole("region", { name: "Estratto a caso" });
    await expect(draw.getByRole("listitem").getByRole("link").first()).toBeInViewport();
    await expect(draw.getByRole("link", { name: "Un altro" })).toHaveAttribute("href", /#results$/);
  });
});

test.describe("with login and platforms", () => {
  test("only on my platforms by default, and all films when unchecked", async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: "platforms", value: "8", url: baseURL! }]);
    await page.goto("/it/list");
    await page.getByRole("link", { name: "Accedi con TMDB" }).first().click();
    await page.getByRole("link", { name: "Approve" }).click();

    await page.goto("/it/tonight");
    await expect(page.getByRole("checkbox", { name: "Solo sulle mie piattaforme" })).toBeChecked();
    await expect(suggestions(page).getByText("Incluso in Netflix, 1 h 58 min: sta nelle tue 2 ore")).toBeVisible();
    await expect(suggestions(page).getByRole("listitem")).toHaveCount(1);

    await page.getByRole("checkbox", { name: "Solo sulle mie piattaforme" }).uncheck();
    await page.getByRole("button", { name: "Un film a caso" }).click();
    await expect(suggestions(page).getByRole("listitem")).toHaveCount(2);
    await expect(suggestions(page).getByRole("link", { name: /Il giardino di sale/ })).toBeVisible();
  });

  test("the one button draws with the chosen genres and time", async ({ page }) => {
    await page.goto("/it/tonight");
    await expect(page.getByRole("button", { name: "Proponi" })).toHaveCount(0);
    await page.locator("summary", { hasText: "Generi" }).click();
    await page.getByLabel("Commedia").check();
    await page.getByLabel("Serata intera").check();
    await page.getByRole("button", { name: "Un film a caso" }).click();
    const draw = page.getByRole("region", { name: "Estratto a caso" });
    // The only comedy: whatever the seed, the draw can't be anything else.
    await expect(draw.getByRole("link", { name: /Tutti a tavola/ })).toBeVisible();
    await expect(page).toHaveURL(/genre=2/);
  });
});
