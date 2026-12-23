import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// Login with TMDB and "La mia lista" (ADR-0002), on the fake TMDB: each login gets a fresh copy of Julia's
// list (watchlist: Il giardino di sale, La stella del mattino; voted: Notte d'ottobre 8; favourite: Notte d'ottobre).

async function login(page: Page, from = "/it/list") {
  await page.goto(from);
  await page.getByRole("link", { name: "Accedi con TMDB" }).first().click();
  await page.getByRole("link", { name: "Approve" }).click();
}

test.describe("without login", () => {
  test("the list is a read-only demo", async ({ page }) => {
    await page.goto("/it/list");
    await expect(page.getByText("Questa è una lista dimostrativa, in sola lettura.")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Esempio: Classici per cominciare" })).toBeVisible();
    await expect(page.getByRole("link", { name: /Notte d'ottobre/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Togli/ })).toHaveCount(0);
  });

  test("the movie page explains why to sign in", async ({ page }) => {
    await page.goto("/it/movie/101");
    await expect(page.getByText("per aggiungerlo alla tua lista o votarlo.")).toBeVisible();
  });

  test("refusing on TMDB comes back with a message", async ({ page }) => {
    await page.goto("/it/list");
    await page.getByRole("link", { name: "Accedi con TMDB" }).first().click();
    await page.getByRole("link", { name: "Deny" }).click();
    await expect(page.getByText("Accesso annullato: su TMDB non è stato dato il permesso.")).toHaveAttribute("role", "alert");
  });
});

test.describe("with login", () => {
  test("logs in, keeps the session in an HttpOnly cookie and greets by name", async ({ page, context }) => {
    await login(page);
    await expect(page).toHaveURL(/\/it\/list$/);
    const cookie = (await context.cookies()).find((c) => c.name === "__Host-session");
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.secure).toBe(true);
    expect(page.url()).not.toContain(cookie!.value.split(".")[1]);

    await page.goto("/it");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/, Julia$/);
    await expect(page.getByRole("button", { name: "Esci (Julia)" })).toBeVisible();
  });

  test("shows the three lists and filters the watched films by vote", async ({ page }) => {
    await login(page);
    await expect(page.getByRole("link", { name: "Da vedere" })).toHaveAttribute("aria-current", "page");
    await expect(page.getByText("2 film", { exact: true })).toBeVisible();

    await page.getByRole("link", { name: "Visti" }).click();
    await expect(page.getByText("Il tuo voto: 8")).toBeVisible();
    await page.getByRole("navigation", { name: "Voto" }).getByRole("link", { name: "8", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Visti con voto da 8 a 8,5" })).toBeVisible();
    await page.getByRole("navigation", { name: "Voto" }).getByRole("link", { name: "9", exact: true }).click();
    await expect(page.getByText("Nessun film con questo voto.")).toBeVisible();
  });

  test("the tabs say how many films, and the order can be turned round", async ({ page }) => {
    await login(page);
    const tabs = page.getByRole("navigation", { name: "Elenchi" });
    await expect(tabs.getByRole("link", { name: "Da vedere" })).toContainText("2");
    await expect(tabs.getByRole("link", { name: "Visti" })).toContainText("1");
    const films = page.getByRole("region", { name: "Da vedere" }).getByRole("listitem");
    await expect(films.first()).toContainText("Il giardino di sale");
    await page.getByRole("link", { name: "Aggiunti di recente" }).click();
    await expect(page).toHaveURL(/sort=oldest/);
    await expect(films.first()).toContainText("La stella del mattino");
  });

  test("removing a film moves the focus and announces it", async ({ page }) => {
    await login(page);
    // The posters are clean until "Modifica".
    await expect(page.getByRole("button", { name: /^Togli/ })).toHaveCount(0);
    await page.getByRole("button", { name: "Modifica" }).click();
    await page.getByRole("button", { name: "Togli: La stella del mattino" }).click();
    await expect(page.getByTestId("list-announcer")).toHaveText("La stella del mattino non è più tra i film da vedere.");
    await expect(page.getByRole("heading", { name: "Da vedere", level: 2 })).toBeFocused();
    await expect(page.getByRole("link", { name: /La stella del mattino/ })).toHaveCount(0);
    await expect(page.getByText("1 film", { exact: true })).toBeVisible();
  });

  test("on the movie page: watchlist, favourite and vote", async ({ page }) => {
    await login(page, "/it/movie/101");
    await expect(page).toHaveURL(/\/it\/movie\/101$/);
    const watchlist = page.getByRole("button", { name: "Da vedere" });
    await expect(watchlist).toHaveAttribute("aria-pressed", "true");

    await page.getByRole("button", { name: "Preferito" }).click();
    await expect(page.getByRole("button", { name: "Preferito" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText("Aggiunto ai preferiti.")).toBeVisible();

    // Choosing the vote saves it at once: the film is watched and leaves "Da vedere".
    const vote = page.getByLabel("Il tuo voto");
    await vote.selectOption("7.5");
    await expect(page.getByText("Visto, con voto 7,5. Tolto dai film da vedere.")).toBeVisible();
    await expect(vote).toHaveValue("7.5");
    await expect(watchlist).toHaveAttribute("aria-pressed", "false");

    await page.goto("/it/list?tab=rated");
    await expect(page.getByRole("link", { name: /La stella del mattino/ })).toBeVisible();
    await expect(page.getByText("Il tuo voto: 7,5")).toBeVisible();
  });

  test("logs out, also on TMDB", async ({ page, context }) => {
    await login(page);
    await page.getByRole("button", { name: /^Esci/ }).click();
    await expect(page).toHaveURL(/\/it$/);
    expect((await context.cookies()).find((c) => c.name === "__Host-session")).toBeUndefined();
    await expect(page.getByRole("link", { name: "Accedi con TMDB" })).toBeVisible();
  });

  test("the logged-in pages pass axe", async ({ page }) => {
    await login(page, "/it/movie/101");
    for (const path of ["/pl/movie/101", "/it/list", "/pl/list?tab=rated&rating=8"]) {
      await page.goto(path);
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      expect(results.violations, path).toEqual([]);
    }
  });

  test("refuses changes from another site", async ({ request, baseURL }) => {
    const response = await request.post(`${baseURL}/api/account/movie/101`, {
      headers: { Origin: "https://evil.example" },
      data: { action: "favorite", value: true },
    });
    expect(response.status()).toBe(403);
  });
});
