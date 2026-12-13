import { expect, test } from "@playwright/test";

// The Uscite page (SPEC, section 7), on the fake TMDB: in two days "Il faro di vetro" comes out in
// cinemas and "La stella del mattino" in digital; "Tutti a tavola" went digital ten days ago.
const inTwoDays = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

test.describe("releases", () => {
  test("a day shows its cinema and digital releases", async ({ page }) => {
    await page.goto(`/it/releases?day=${inTwoDays}`);
    await expect(page.getByRole("heading", { level: 1, name: "Uscite in Italia" })).toBeVisible();
    await expect(page.getByRole("status")).toHaveText("2 uscite.");
    const day = page.getByRole("region", { name: /\d/ });
    await expect(day.getByRole("link", { name: /Il faro di vetro/ })).toBeVisible();
    await expect(day.getByText("Al cinema", { exact: true })).toBeVisible();
    await expect(day.getByText("In digitale", { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: /: 2 uscite$/ })).toHaveAttribute("aria-current", "date");
    await expect(page.getByText(/non su quale piattaforma/)).toBeVisible();
  });

  test("the weeks go forward and back, never into the past", async ({ page }) => {
    await page.goto("/it/releases");
    await expect(page.getByRole("link", { name: "Settimana prima" })).toHaveCount(0);
    await page.getByRole("link", { name: "Settimana dopo" }).click();
    await expect(page).toHaveURL(/\/it\/releases\?day=\d{4}-\d{2}-\d{2}$/);
    await expect(page.getByRole("link", { name: "Settimana prima" })).toBeVisible();
    // A day out of range falls back to today.
    await page.goto("/it/releases?day=2000-01-01");
    await expect(page.getByRole("link", { name: "Settimana prima" })).toHaveCount(0);
  });

  test("with login: only the watchlist", async ({ page }) => {
    await page.goto("/it/list");
    await page.getByRole("link", { name: "Accedi con TMDB" }).first().click();
    await page.getByRole("link", { name: "Approve" }).click();
    await expect(page).toHaveURL(/\/it\/list/);
    await page.goto(`/it/releases?day=${inTwoDays}`);
    await page.getByRole("link", { name: "Solo la mia watchlist" }).click();
    await expect(page).toHaveURL(/mine=1/);
    await expect(page.getByRole("status")).toHaveText("1 uscita.");
    await expect(page.getByRole("link", { name: /La stella del mattino/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /Il faro di vetro/ })).toHaveCount(0);
  });

  test("the Home leads to the calendar", async ({ page }) => {
    await page.goto("/it");
    await page.getByRole("link", { name: "Calendario delle uscite" }).click();
    await expect(page).toHaveURL(/\/it\/releases$/);
  });
});
