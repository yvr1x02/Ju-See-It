import { expect, test } from "@playwright/test";

test.describe("preferences", () => {
  test("saves the platforms in a cookie and the movie page uses them", async ({ page, context }) => {
    await page.goto("/it/settings");
    await page.getByRole("checkbox", { name: "Netflix" }).check();
    await page.getByRole("button", { name: "Salva le piattaforme" }).click();
    await expect(page.getByRole("status")).toHaveText("Piattaforme salvate.");
    await expect(page.getByText("1 piattaforma scelta.")).toBeVisible();
    const cookie = (await context.cookies()).find((c) => c.name === "platforms");
    expect(cookie?.value).toBe("8");
    expect(cookie?.httpOnly).toBe(true);

    await page.goto("/it/movie/101");
    await expect(page.getByText("Netflix (la tua)")).toBeVisible();
  });

  test("offers the platforms in Italy, with no country to choose", async ({ page }) => {
    await page.goto("/en/settings");
    // The fake TMDB names countries only in Italian.
    await expect(page.getByRole("group", { name: "Your platforms in Italia" })).toBeVisible();
    await expect(page.locator("select")).toHaveCount(0);
  });
});
