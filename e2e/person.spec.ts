import { expect, test } from "@playwright/test";

test.describe("person page", () => {
  test("lists the films a director directed, upcoming ones marked", async ({ page }) => {
    await page.goto("/it/person/201");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Marta Valli");
    await expect(page.getByText("Nato/a il 14 marzo 1971 a Trieste, Italia")).toBeVisible();
    await expect(page.getByRole("status")).toHaveText("2 film");
    await expect(page.getByText("In uscita")).toBeVisible();
  });

  test("an actor opens on their roles", async ({ page }) => {
    await page.goto("/it/person/202");
    await expect(page.getByText("La biografia non è disponibile in italiano")).toBeVisible();
    await expect(page.getByText("nel ruolo di Il capotreno")).toBeVisible();
  });

  test("filters to the user's platforms", async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: "platforms", value: "337", url: baseURL! }]);
    await page.goto("/it/person/202?mine=1");
    await expect(page.getByRole("status")).toHaveText("1 film");
    await expect(page.getByRole("link", { name: /La stella del mattino/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /Notte d'ottobre/ })).toHaveCount(0);
  });
});
