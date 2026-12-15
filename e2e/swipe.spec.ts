import { expect, test, type Page } from "@playwright/test";

// "Scopri": one film at a time on the fake TMDB, with its trailer in the card. Without login the deck has
// the new films on streaming and the trending ones; with login, Julia's own films are left out.

const card = (page: Page) => page.getByRole("article");

test.describe("without login", () => {
  test("shows one film at a time and skips it", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto("/it/swipe");
    await expect(page.getByRole("heading", { level: 1, name: "Scopri" })).toBeVisible();
    const first = await card(page).getByRole("heading", { level: 2 }).textContent();
    await expect(page.getByText(/^1 di \d+$/)).toBeVisible();
    await page.getByRole("button", { name: "Salta" }).click();
    await expect(page.getByText(/^2 di \d+$/)).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: `Saltato: ${first}.` })).toBeVisible();
    await expect(card(page).getByRole("heading", { level: 2 })).not.toHaveText(first!);
    // Undo brings it back.
    await page.getByRole("button", { name: "Annulla l'ultima scelta" }).click();
    await expect(card(page).getByRole("heading", { level: 2 })).toHaveText(first!);
  });

  test("plays the trailer in the card", async ({ page }) => {
    await page.goto("/it/swipe");
    // La stella del mattino has an Italian trailer; skip until it is on top.
    for (let turn = 0; turn < 6; turn++) {
      if ((await card(page).getByRole("heading", { level: 2 }).textContent()) === "La stella del mattino") break;
      await page.keyboard.press("ArrowLeft");
      await page.waitForTimeout(300);
    }
    await expect(card(page).getByRole("heading", { level: 2 })).toHaveText("La stella del mattino");
    // Its platforms in Italy are on the card.
    await expect(card(page).getByRole("list", { name: "In abbonamento in Italia" }).getByRole("listitem")).toHaveCount(2);
    await card(page).getByRole("button", { name: "Guarda il trailer" }).click();
    const player = card(page).locator("iframe");
    await expect(player).toHaveAttribute("src", /youtube-nocookie\.com\/embed\/fake-trailer/);
    await expect(card(page).getByRole("button", { name: "Chiudi il trailer" })).toBeFocused();
  });

  test("asks to sign in to save a film", async ({ page }) => {
    await page.goto("/it/swipe");
    await page.getByRole("button", { name: "Da vedere" }).click();
    await expect(page.getByRole("status").getByRole("link", { name: "Accedi con TMDB" })).toBeVisible();
    await expect(page.getByText(/^1 di \d+$/)).toBeVisible();
  });
});

test.describe("with login", () => {
  test("leaves out Julia's films and adds one to Da vedere by swiping right", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto("/it/swipe");
    // On the phone the notice is hidden: "Da vedere" asks to sign in.
    await expect(page.getByRole("link", { name: "Accedi con TMDB" })).toHaveCount(0);
    await page.getByRole("button", { name: "Da vedere" }).click();
    await page.getByRole("status").getByRole("link", { name: "Accedi con TMDB" }).click();
    await page.getByRole("link", { name: "Approve" }).click();
    await expect(page).toHaveURL(/\/it\/swipe$/);

    // Julia has La stella del mattino and Il giardino di sale in Da vedere, and voted Notte d'ottobre.
    const titles: string[] = [];
    const total = Number((await page.getByText(/^1 di \d+$/).textContent())!.split(" di ")[1]);
    for (let turn = 0; turn < total; turn++) {
      titles.push((await card(page).getByRole("heading", { level: 2 }).textContent())!);
      if (turn < total - 1) {
        await page.getByRole("button", { name: "Salta" }).click();
        await expect(page.getByText(`${turn + 2} di ${total}`)).toBeVisible();
      }
    }
    expect(titles).not.toContain("La stella del mattino");
    expect(titles).not.toContain("Il giardino di sale");
    expect(titles).not.toContain("Notte d'ottobre");

    // The last card, dragged to the right.
    const last = titles.at(-1)!;
    const box = (await card(page).boundingBox())!;
    const y = box.y + box.height - 20;
    await page.mouse.move(box.x + box.width / 2, y);
    await page.mouse.down();
    for (let step = 1; step <= 10; step++) await page.mouse.move(box.x + box.width / 2 + step * 25, y);
    await page.mouse.up();
    await expect(page.getByRole("status").filter({ hasText: `${last} è in Da vedere.` })).toBeVisible();
    await expect(page.getByText("Hai visto tutte le proposte")).toBeVisible();

    await page.goto("/it/list");
    await expect(page.getByRole("link", { name: new RegExp(last) })).toBeVisible();
  });
});
