import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// The user's own lists on TMDB (Liste), on the fake TMDB: each login gets "Halloween" with "Notte d'ottobre".
async function login(page: Page, from = "/it/list") {
  await page.goto(from);
  await page.getByRole("link", { name: "Accedi con TMDB" }).first().click();
  await page.getByRole("link", { name: "Approve" }).click();
}

test("without login, the lists page sends to La mia lista", async ({ page }) => {
  await page.goto("/it/lists");
  await expect(page).toHaveURL(/\/it\/list$/);
});

test("create a list, fill it from a film's page, empty it and delete it", async ({ page }) => {
  await login(page);
  await page.getByRole("link", { name: "Le tue liste" }).click();
  await expect(page).toHaveURL(/\/it\/lists$/);
  await expect(page.getByRole("link", { name: /Halloween/ })).toContainText("1 film");
  await expect(page.getByRole("navigation", { name: "Navigazione principale" }).last().getByRole("link", { name: "La mia lista" })).toHaveAttribute("aria-current", "page");

  await page.getByLabel("Nome della nuova lista").fill("Da vedere con Julia");
  await page.getByRole("button", { name: "Crea lista" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Da vedere con Julia" })).toBeVisible();
  await expect(page.getByText("Questa lista è vuota.")).toBeVisible();

  await page.goto("/it/movie/101");
  const lists = page.getByRole("region", { name: "Le tue liste" });
  const toggle = lists.getByRole("button", { name: "Da vedere con Julia" });
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await expect(lists.getByRole("button", { name: "Halloween" })).toHaveAttribute("aria-pressed", "false");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(lists.getByRole("status")).toHaveText("Aggiunto a «Da vedere con Julia».");

  await page.goto("/it/lists");
  await page.getByRole("link", { name: /Da vedere con Julia/ }).click();
  await expect(page.getByRole("link", { name: /La stella del mattino/ })).toBeVisible();
  await page.getByRole("button", { name: "Togli dalla lista: La stella del mattino" }).click();
  await expect(page.getByRole("status").filter({ hasText: "tolto dalla lista" })).toHaveText("«La stella del mattino» tolto dalla lista.");
  await expect(page.getByText("Questa lista è vuota.")).toBeVisible();

  await page.getByRole("button", { name: "Elimina la lista" }).click();
  await expect(page.getByText("Eliminare «Da vedere con Julia» dal tuo account TMDB?")).toBeVisible();
  await page.getByRole("button", { name: "Sì, elimina" }).click();
  await expect(page).toHaveURL(/\/it\/lists$/);
  await expect(page.getByRole("link", { name: /Da vedere con Julia/ })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Halloween/ })).toBeVisible();
});

test("a new list from the film's page already holds the film", async ({ page }) => {
  await login(page, "/it/list");
  await page.goto("/it/movie/102");
  const lists = page.getByRole("region", { name: "Le tue liste" });
  await expect(lists.getByLabel("Nome della nuova lista")).toHaveCount(0);
  await lists.getByRole("button", { name: "Nuova lista" }).click();
  await expect(lists.getByLabel("Nome della nuova lista")).toBeFocused();
  await lists.getByLabel("Nome della nuova lista").fill("Primavera");
  await lists.getByRole("button", { name: "Crea e aggiungi" }).click();
  await expect(lists.getByRole("button", { name: "Primavera" })).toHaveAttribute("aria-pressed", "true");
  await expect(lists.getByLabel("Nome della nuova lista")).toHaveCount(0);
  await page.goto("/it/lists");
  await expect(page.getByRole("link", { name: /Primavera/ })).toContainText("1 film");
});

test("an unknown list is not found", async ({ page }) => {
  await login(page);
  const response = await page.goto("/it/lists/99999");
  expect(response?.status()).toBe(404);
});

test.describe("on the phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("the lists pages and the film's lists pass axe", async ({ page }) => {
    await login(page);
    for (const path of ["/it/lists", "/it/movie/103"]) {
      await page.goto(path);
      await expect(page.getByRole("link", { name: /Halloween/ }).or(page.getByRole("button", { name: "Halloween" }))).toBeVisible();
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      expect(results.violations, path).toEqual([]);
    }
    await page.goto("/it/lists");
    await page.getByRole("link", { name: /Halloween/ }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Halloween" })).toBeVisible();
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    expect(results.violations).toEqual([]);
  });
});
