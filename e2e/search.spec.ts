import { expect, test } from "@playwright/test";

// Search by title and by director/actor, on the fake TMDB (e2e/fake-tmdb.mjs).
test.describe("search page", () => {
  test("finds films and people by name, without series", async ({ page }) => {
    await page.goto("/it/search?q=stella");
    await expect(page.getByRole("status")).toHaveText("1 risultato per «stella»");
    await expect(page.getByRole("link", { name: /La stella del mattino/ })).toBeVisible();
    await expect(page.getByText("Stella polare")).toHaveCount(0);
  });

  test("results appear while typing, and the bar keeps the focus", async ({ page }) => {
    await page.goto("/it/search");
    const bar = page.getByRole("searchbox", { name: "Titolo o nome" });
    await bar.pressSequentially("stel", { delay: 40 });
    await expect(page).toHaveURL(/q=stel/);
    await expect(page.getByRole("status")).toHaveText("1 risultato per «stel»");
    await expect(bar).toBeFocused();
    await bar.pressSequentially("la");
    await expect(page.getByRole("status")).toHaveText("1 risultato per «stella»");
    await expect(bar).toHaveValue("stella");
  });

    test("filters by director, keeping only the films they directed", async ({ page }) => {
    await page.goto("/it/search");
    // Only the search bar shows; the filters open on request.
    await expect(page.getByLabel("Regista")).toBeHidden();
    await page.locator("summary", { hasText: "Filtri" }).click();
    await page.getByLabel("Regista").fill("valli");
    await page.getByRole("button", { name: "Applica i filtri" }).click();
    await expect(page).toHaveURL(/director=valli/);
    await expect(page.getByRole("status")).toHaveText("2 film diretti da Marta Valli.");
    // Marta Valli also wrote "Notte d'ottobre": not a film she directed.
    await expect(page.getByRole("link", { name: /Notte d'ottobre/ })).toHaveCount(0);
  });

  test("combines actor, decade and platform", async ({ page }) => {
    await page.goto("/en/search?actor=ruiz&decade=1990&platform=8");
    await expect(page.getByRole("status")).toHaveText("1 film with Tomás Ruiz.");
    await expect(page.getByRole("link", { name: /October Night/ })).toBeVisible();
    await expect(page.getByRole("checkbox", { name: "Netflix" })).toBeChecked();
    // Filters in the address: the panel is open and says how many are on.
    await expect(page.getByText("(3 active)")).toBeVisible();
  });

  test("finds psychological films through TMDB's keywords", async ({ page }) => {
    await page.goto("/it/search");
    await page.locator("summary", { hasText: "Filtri" }).click();
    await page.getByLabel("Genere", { exact: true }).selectOption({ label: "Psicologico" });
    await page.getByRole("button", { name: "Applica i filtri" }).click();
    await expect(page).toHaveURL(/genre=psychological/);
    await expect(page.getByRole("status")).toHaveText("1 film con questi filtri.");
    await expect(page.getByRole("link", { name: /Notte d'ottobre/ })).toBeVisible();
  });

  test("says when a person is not found", async ({ page }) => {
    await page.goto("/it/search?director=nessuno");
    await expect(page.getByRole("status")).toHaveText("Non ho trovato: nessuno.");
  });

  test("explains TMDB's rate limit", async ({ page }) => {
    await page.goto(`/it/search?${new URLSearchParams({ q: "troppe richieste" })}`);
    await expect(page.getByText("Riprova tra 7 secondi.", { exact: false })).toBeVisible();
  });
});

test.describe("quick search", () => {
  test("opens with Ctrl+K and goes to a result with the keyboard", async ({ page }) => {
    await page.goto("/it");
    await page.keyboard.press("Control+k");
    const input = page.getByRole("combobox", { name: "Cerca un film o una persona" });
    await expect(input).toBeFocused();
    await input.fill("ruiz");
    await expect(page.getByRole("dialog").getByRole("status")).toHaveText("1 risultato");
    await expect(page.getByRole("option", { name: /Tomás Ruiz/ })).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/it\/person\/202$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tomás Ruiz");
  });

  test("the last option opens all results", async ({ page }) => {
    await page.goto("/it");
    await page.getByRole("button", { name: "Cerca" }).click();
    await page.getByRole("combobox").fill("notte");
    await expect(page.getByRole("option")).toHaveCount(2);
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/it\/search\?q=notte$/);
  });

  test("closes with Esc and gives the focus back", async ({ page }) => {
    await page.goto("/it");
    const button = page.getByRole("button", { name: "Cerca" });
    await button.click();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(button).toBeFocused();
  });
});
