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

  test("changing the country clears the platforms", async ({ page, context }) => {
    await page.goto("/it/settings");
    await page.getByRole("checkbox", { name: "Netflix" }).check();
    await page.getByRole("button", { name: "Salva le piattaforme" }).click();
    // Wait for the answer: React resets the form when the action ends.
    await expect(page.getByText("1 piattaforma scelta.")).toBeVisible();
    await page.getByLabel("Paese").selectOption("ES");
    await page.getByRole("button", { name: "Salva il paese" }).click();
    await expect(page.getByRole("status")).toHaveText("Paese salvato.");
    await expect(page.getByText("Le tue piattaforme in Spagna")).toBeVisible();
    await expect(page.getByRole("checkbox", { name: "Netflix" })).not.toBeChecked();
    expect((await context.cookies()).find((c) => c.name === "region")?.value).toBe("ES");
  });
});
