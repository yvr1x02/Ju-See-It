import { expect, test } from "@playwright/test";

// The Home (SPEC, section 1), on the fake TMDB.
test.describe("home", () => {
  test("shows the film in the spotlight and the rows of the country", async ({ page }) => {
    await page.goto("/it");
    const featured = page.getByRole("region", { name: "La stella del mattino" });
    await expect(featured.getByText("In evidenza al cinema")).toBeVisible();
    await expect(featured.getByRole("link", { name: "Scopri il film: La stella del mattino" })).toHaveAttribute("href", "/it/movie/101");

    // TMDB's "now playing" says two films; only one has an Italian cinema release of the last weeks.
    const cinema = page.getByRole("list", { name: "Ora al cinema in Italia" });
    await expect(cinema.getByRole("listitem")).toHaveCount(1);
    await expect(cinema.getByText(/^Al cinema dal \d+ \w+/)).toBeVisible();
    await expect(page.getByRole("list", { name: "Di tendenza questa settimana" }).getByRole("listitem")).toHaveCount(3);
    await expect(page.getByRole("list", { name: "Nuovi in streaming in Italia" }).getByRole("link", { name: /Tutti a tavola/ })).toBeVisible();
  });

  test("genres lead to the search", async ({ page }) => {
    await page.goto("/it");
    await page.getByRole("link", { name: "Dramma" }).click();
    await expect(page).toHaveURL(/\/it\/search\?genre=3$/);
    await expect(page.getByLabel("Genere")).toHaveValue("3");
  });

  test("with login and platforms: the watchlist films on your platforms", async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: "platforms", value: "337", url: baseURL! }]);
    await page.goto("/it/list");
    await page.getByRole("link", { name: "Accedi con TMDB" }).first().click();
    await page.getByRole("link", { name: "Approve" }).click();
    await page.goto("/it");
    const row = page.getByRole("list", { name: "Dalla tua watchlist, ora sulle tue piattaforme" });
    await expect(row.getByRole("listitem")).toHaveCount(1);
    await expect(row.getByText("Su Disney Plus")).toBeVisible();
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
    await nav.getByRole("link", { name: "Cerca" }).click();
    await expect(page).toHaveURL(/\/it\/search$/);
  });

  test("the header keeps only the name and the search; login and language are in Preferences", async ({ page }) => {
    await page.goto("/it");
    const banner = page.getByRole("banner");
    const header = await banner.boundingBox();
    expect(header!.height).toBeLessThan(80);
    await expect(banner.getByRole("button", { name: "Cerca" })).toBeVisible();
    await expect(banner.getByRole("link", { name: /Accedi/ })).toBeHidden();
    await page.goto("/it/settings");
    const account = page.getByRole("region", { name: "Account e lingua" });
    await expect(account.getByRole("link", { name: "Accedi" })).toBeVisible();
    await expect(account.getByRole("button", { name: /Lingua/ })).toBeVisible();
  });
});
