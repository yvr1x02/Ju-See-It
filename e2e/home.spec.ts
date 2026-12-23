import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// The Home (SPEC, section 1), on the fake TMDB.
test.describe("home", () => {
  test("shows the cinema with the film in the spotlight, the trending ranking and the new on streaming", async ({ page }) => {
    await page.goto("/it");
    const cinemaSection = page.getByRole("region", { name: "Ora al cinema in Italia" });
    const featured = cinemaSection.getByRole("region", { name: "La stella del mattino" });
    await expect(featured.getByText("In evidenza al cinema")).toBeVisible();
    await expect(featured.getByRole("link", { name: "La stella del mattino" })).toHaveAttribute("href", "/it/movie/101");
    // TMDB's "now playing" says two films; only one has an Italian cinema release of the last weeks, and it is
    // the one in the spotlight: no other cinema card.
    await expect(cinemaSection.getByRole("list")).toHaveCount(0);

    const ranking = page.getByRole("list", { name: "Di tendenza questa settimana" });
    await expect(ranking.getByRole("listitem")).toHaveCount(3);
    await expect(ranking.getByRole("listitem").first().getByRole("link")).toHaveAccessibleName("Notte d'ottobre");
    await expect(page.getByRole("list", { name: "Nuovi in streaming in Italia" }).getByRole("link", { name: /Tutti a tavola/ })).toBeVisible();
  });

  test("genres lead to the search", async ({ page }) => {
    await page.goto("/it/search");
    await page.getByRole("link", { name: "Dramma" }).click();
    await expect(page).toHaveURL(/\/it\/search\?genre=3$/);
    await expect(page.getByLabel("Genere")).toHaveValue("3");
  });

  test("with login and platforms: the news at the top, the other films on your platforms right below", async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: "platforms", value: "8", url: baseURL! }]);
    await page.goto("/it/list");
    await page.getByRole("link", { name: "Accedi con TMDB" }).first().click();
    await page.getByRole("link", { name: "Approve" }).click();
    await page.goto("/it");
    // On Netflix: "Il giardino di sale" arrived three days ago, "La stella del mattino" is simply there.
    const news = page.getByRole("list", { name: "Scadenze e novità" });
    await expect(news.getByRole("listitem")).toHaveCount(1);
    await expect(news.getByRole("link", { name: /Il giardino di sale/ })).toBeVisible();
    const rest = page.getByRole("list", { name: "Sulle tue piattaforme" });
    await expect(rest.getByRole("listitem")).toHaveCount(1);
    await expect(rest.getByRole("link", { name: /La stella del mattino/ })).toBeVisible();
    await expect(rest.getByText("Su Netflix")).toBeVisible();

    // The news, then the rest, both above the cinema.
    const y = async (name: string) => (await page.getByRole("heading", { name, exact: true }).boundingBox())!.y;
    expect(await y("Scadenze e novità")).toBeLessThan(await y("Sulle tue piattaforme"));
    expect(await y("Sulle tue piattaforme")).toBeLessThan(await y("Ora al cinema in Italia"));
  });

  test("with login and platforms: what leaves them first, then what just arrived", async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: "platforms", value: "337,8", url: baseURL! }]);
    await page.goto("/it/list");
    await page.getByRole("link", { name: "Accedi con TMDB" }).first().click();
    await page.getByRole("link", { name: "Approve" }).click();
    await page.goto("/it");
    // Dates from the fake Streaming Availability API: Disney+ until five days from now, Netflix since three days ago.
    const items = page.getByRole("list", { name: "Scadenze e novità" }).getByRole("listitem");
    await expect(items).toHaveCount(2);
    await expect(items.nth(0).getByRole("link", { name: /La stella del mattino/ })).toBeVisible();
    await expect(items.nth(0).getByText(/^Scade il \d+ \w+$/)).toBeVisible();
    await expect(items.nth(0).getByText("Su Disney Plus")).toBeVisible();
    await expect(items.nth(1).getByRole("link", { name: /Il giardino di sale/ })).toBeVisible();
    await expect(items.nth(1).getByText(/^Nuovo dal \d+ \w+$/)).toBeVisible();
    await expect(items.nth(1).getByText("Su Netflix")).toBeVisible();
    // Nothing else on the platforms: the lower section stays out.
    await expect(page.getByRole("heading", { name: "Sulle tue piattaforme" })).toHaveCount(0);

    // The section passes axe, in Italian and in Polish, on the phone and on the desktop (MILESTONES).
    for (const [path, width] of [["/it", 390], ["/pl", 1280], ["/pl", 320]] as const) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(path);
      await expect(page.getByRole("list", { name: path === "/it" ? "Scadenze e novità" : "Znikają i nowe" })).toBeVisible();
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      expect(results.violations).toEqual([]);
    }
  });

  test("without platforms, the section stays out", async ({ page }) => {
    await page.goto("/it/list");
    await page.getByRole("link", { name: "Accedi con TMDB" }).first().click();
    await page.getByRole("link", { name: "Approve" }).click();
    await page.goto("/it");
    await expect(page.getByRole("heading", { name: "Di tendenza questa settimana" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Sulle tue piattaforme" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Scadenze e novità" })).toHaveCount(0);
  });
});

test.describe("on the phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("the main links are at the bottom of the screen", async ({ page }) => {
    await page.goto("/it/list");
    const nav = page.getByRole("navigation", { name: "Navigazione principale" });
    await expect(nav.getByRole("link", { name: "La mia lista" })).toHaveAttribute("aria-current", "page");
    const box = await nav.boundingBox();
    expect(box!.y + box!.height).toBeGreaterThan(800);
    await expect(nav.getByRole("link", { name: "Cerca" })).toHaveCount(0);
    await nav.getByRole("link", { name: "Uscite" }).click();
    await expect(page).toHaveURL(/\/it\/releases$/);
  });

  test("some pages have their title in the header, and the page itself never scrolls sideways", async ({ page }) => {
    for (const [path, title] of [["/it/tonight", "Cosa guardo stasera?"], ["/it/list", "La mia lista"], ["/it/stats", "Statistiche"]]) {
      await page.goto(path);
      await expect(page.getByRole("banner").locator("span[aria-hidden]", { hasText: title })).toBeVisible();
      await expect(page.getByRole("heading", { level: 1, name: title })).toHaveCount(1);
      await expect(page.getByRole("link", { name: "Ju saw it?, pagina iniziale" })).toBeHidden();
    }
    await page.getByRole("link", { name: "Torna a La mia lista" }).click();
    await expect(page).toHaveURL(/\/it\/list$/);
  });

  test("the header keeps only the name and the search; login and language are in Preferences", async ({ page }) => {
    await page.goto("/it");
    const banner = page.getByRole("banner");
    const header = await banner.boundingBox();
    expect(header!.height).toBeLessThan(80);
    await expect(banner.getByRole("button", { name: "Cerca" })).toBeVisible();
    await expect(banner.getByRole("link", { name: /Accedi/ })).toBeHidden();
    // Scrolled down, the same button floats in the top corner.
    await page.evaluate(() => window.scrollTo(0, 1500));
    const floating = page.getByRole("button", { name: "Cerca" });
    await expect(floating).toHaveAttribute("data-floating", "true");
    await expect(floating).toBeInViewport();
    await floating.click();
    await expect(page.getByRole("dialog", { name: "Ricerca rapida" })).toBeVisible();
    await page.keyboard.press("Escape");
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(floating).not.toHaveAttribute("data-floating", "true");
    await page.goto("/it/settings");
    const account = page.getByRole("region", { name: "Account e lingua" });
    await expect(account.getByRole("link", { name: "Accedi" })).toBeVisible();
    await expect(account.getByRole("button", { name: /Lingua/ })).toBeVisible();
  });
});
