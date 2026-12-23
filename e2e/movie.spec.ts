import { expect, test } from "@playwright/test";

// The movie page with "Dove vederlo" (SPEC, section 2), on the fake TMDB.
test.describe("movie page", () => {
  test("shows the facts and where to watch it in Italy", async ({ page }) => {
    await page.goto("/it/movie/101");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("La stella del mattino");
    await expect(page.getByText("1 h 58 min")).toBeVisible();
    await expect(page.getByRole("link", { name: "Marta Valli" })).toBeVisible();

    const where = page.getByRole("region", { name: "Dove vederlo in Italia" });
    await expect(where.getByRole("heading", { name: "In abbonamento" })).toBeVisible();
    await expect(where.getByRole("listitem")).toHaveText([
      ...["Netflix", "Disney Plus", "Apple TV", "Apple TV"],
      // Then the showtimes and the release dates, in the same box.
      ...["UCI Cinemas", "The Space Cinema", "Cerca gli orari vicino a te"],
      ...[/^Al cinema in Italia: /, /^In digitale in Italia: /],
    ]);
    await expect(where.getByRole("link", { name: /Tutte le offerte su TMDB/ })).toHaveAttribute(
      "href",
      "https://www.themoviedb.org/movie/101/watch?locale=IT",
    );
  });

  test("puts the user's platforms first", async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: "platforms", value: "337", url: baseURL! }]);
    await page.goto("/it/movie/101");
    const subscription = page.getByRole("region", { name: "Dove vederlo in Italia" }).getByRole("list").first();
    await expect(subscription.getByRole("listitem")).toHaveText(["✓ Disney Plus (la tua)", "Netflix"]);
    await expect(page.getByText("Scegli le tue piattaforme")).toHaveCount(0);
  });

  test("always shows the platforms in Italy, whatever the language", async ({ page, context, baseURL }) => {
    // An old country cookie from before the choice was removed is ignored.
    await context.addCookies([{ name: "region", value: "PL", url: baseURL! }]);
    await page.goto("/pl/movie/101");
    await expect(page.getByRole("listitem").filter({ hasText: "Netflix" }).first()).toBeVisible();
    await expect(page.getByText("Amazon Prime Video")).toHaveCount(0);
  });

  test("an upcoming film says when it reaches cinemas", async ({ page }) => {
    await page.goto("/it/movie/102");
    await expect(page.getByText("Al momento questo film non è su nessuna piattaforma in Italia.")).toBeVisible();
    await expect(page.getByText("Al cinema dal 1 marzo 2099.")).toBeVisible();
  });

  test("falls back to the English plot, marked as English", async ({ page }) => {
    await page.goto("/it/movie/103");
    await expect(page.getByText("A night train, a missing letter.")).toHaveAttribute("lang", "en");
  });

  test("a film in cinemas links to the showtimes; an old one does not", async ({ page }) => {
    await page.goto("/it/movie/101");
    const showtimes = page.getByRole("region", { name: "Orari al cinema" });
    await expect(showtimes.getByRole("link", { name: "UCI Cinemas" })).toHaveAttribute("href", "https://ucicinemas.it/");
    await expect(showtimes.getByRole("link", { name: "The Space Cinema" })).toBeVisible();
    await expect(showtimes.getByRole("link", { name: "Cerca gli orari vicino a te" })).toHaveAttribute("href", /google\.com\/search\?q=La\+stella/);
    await page.goto("/it/movie/103");
    await expect(page.getByRole("region", { name: "Orari al cinema" })).toHaveCount(0);
  });

    test("someone playing themselves is not shown as the character \"Self\"", async ({ page }) => {
    await page.goto("/it/movie/105");
    const cast = page.getByRole("region", { name: "Cast" });
    await expect(cast.getByText("Nel ruolo di sé stessa")).toBeVisible();
    await expect(cast.getByText("Self", { exact: true })).toHaveCount(0);
  });

  test("an unknown film is a 404", async ({ page }) => {
    const response = await page.goto("/it/movie/999");
    expect(response?.status()).toBe(404);
  });
});

test.describe("trailer", () => {
  // The player is YouTube's: the tests stay offline and only check what the page asks for.
  test.beforeEach(async ({ page }) => {
    await page.route(/youtube(-nocookie)?\.com/, (route) => route.fulfill({ status: 200, contentType: "text/html", body: "<title>player</title>" }));
  });

  test("plays in the page, and closing it gives the focus back", async ({ page }) => {
    await page.goto("/it/movie/101");
    const open = page.getByRole("button", { name: "Guarda il trailer" });
    await open.click();
    const player = page.locator('iframe[title^="Trailer di"]');
    await expect(player).toHaveAttribute("src", /^https:\/\/www\.youtube-nocookie\.com\/embed\/fake-trailer\?.*autoplay=1/);
    await expect(page.getByRole("link", { name: /Apri su YouTube/ })).toHaveAttribute("href", "https://www.youtube.com/watch?v=fake-trailer");
    await page.getByRole("button", { name: "Chiudi il trailer" }).click();
    await expect(player).toHaveCount(0);
    await expect(open).toBeFocused();
  });

  test("without an Italian trailer, the English one says so", async ({ page }) => {
    await page.goto("/it/movie/103");
    await expect(page.getByRole("button", { name: "Guarda il trailer (in inglese)" })).toBeVisible();
  });
});

test.describe("ends at", () => {
  test.use({ timezoneId: "Europe/Rome" });

  test("says when the film ends if started now, in the browser's time zone", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-14T21:50:00+01:00"));
    await page.goto("/it/movie/101");
    await expect(page.getByText("Se inizi adesso, finisce alle 23:48")).toBeVisible();
  });

  test("says when it ends tomorrow", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-14T23:30:00+01:00"));
    await page.goto("/it/movie/101");
    await expect(page.getByText("Se inizi adesso, finisce alle 01:28 (domani)")).toBeVisible();
  });
});

test.describe("saga", () => {
  test("says the film is part of a saga and shows its films in order, above the similar films", async ({ page }) => {
    await page.goto("/it/movie/101");
    const link = page.getByRole("link", { name: /Fa parte della saga: La saga della notte/ });
    await expect(link).toContainText("Capitolo 2 di 2");
    const saga = page.getByRole("region", { name: "La saga" });
    const films = saga.getByRole("listitem");
    await expect(films).toHaveCount(2);
    await expect(films.first()).toContainText("Notte d'ottobre");
    await expect(films.last()).toContainText("Questo film");
    const sagaTop = await saga.boundingBox();
    const similarTop = await page.getByRole("region", { name: "Film simili" }).boundingBox();
    expect(sagaTop!.y).toBeLessThan(similarTop!.y);
  });

  test("marks the films of the saga already seen", async ({ page }) => {
    await page.goto("/it/list");
    await page.getByRole("link", { name: "Accedi con TMDB" }).first().click();
    await page.getByRole("link", { name: "Approve" }).click();
    await page.goto("/it/movie/101");
    await expect(page.getByRole("region", { name: "La saga" }).getByRole("listitem").first()).toContainText("Visto");
  });
});

test.describe("image viewer", () => {
  // A 2×3 PNG stands in for every TMDB picture.
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAIAAAADCAIAAAA2iEnWAAAAEElEQVR4nGOYzeAORAwoFAA5qwVNPaHMbAAAAABJRU5ErkJggg==",
    "base64",
  );

  test("opens the poster and the still full screen, and closes again", async ({ page }) => {
    await page.route("https://image.tmdb.org/**", (route) => route.fulfill({ contentType: "image/png", body: png }));
    await page.goto("/it/movie/102");
    const opener = page.getByRole("button", { name: "Ingrandisci le immagini di Il giardino di sale" });
    await opener.click();
    const viewer = page.getByRole("dialog", { name: "Ingrandisci le immagini di Il giardino di sale" });
    await expect(viewer).toBeVisible();
    await expect(viewer.getByRole("img", { name: "Locandina di Il giardino di sale" })).toHaveAttribute("src", /\/original\/e2e-poster\.png$/);
    await expect(viewer.getByRole("img", { name: "Immagine da Il giardino di sale" })).toHaveAttribute("src", /\/original\/e2e-backdrop\.png$/);
    await page.keyboard.press("Escape");
    await expect(viewer).toBeHidden();
    await expect(opener).toBeFocused();
    await opener.click();
    await viewer.getByRole("button", { name: "Chiudi" }).click();
    await expect(viewer).toBeHidden();
  });

  test("has no viewer when the film has no pictures", async ({ page }) => {
    await page.goto("/it/movie/101");
    await expect(page.getByRole("button", { name: /Ingrandisci le immagini/ })).toHaveCount(0);
  });
});
