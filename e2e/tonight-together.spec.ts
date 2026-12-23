import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type Page } from "@playwright/test";

// "Stasera insieme" (ADR-0008): Stasera on a shared list, on the platforms everyone has. On the fake TMDB and
// the in-memory Postgres, as in shared-lists.spec.ts. La stella del mattino (101): Netflix and Disney Plus,
// 1 h 58 min; Il giardino di sale (102): nowhere, 1 h 35 min; Notte d'ottobre (103): Netflix, 1 h 41 min.

const axeTags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function savePlatforms(page: Page, names: string[]) {
  await page.goto("/it/settings");
  for (const name of ["Netflix", "Disney Plus"]) await page.getByRole("checkbox", { name }).setChecked(names.includes(name));
  await page.getByRole("button", { name: "Salva le piattaforme" }).click();
  await expect(page.getByRole("status")).toHaveText("Piattaforme salvate.");
}

async function addToShared(page: Page, movie: number) {
  await page.goto(`/it/movie/${movie}`);
  await page.getByRole("button", { name: "Liste", exact: true }).click();
  const shared = page.getByRole("region", { name: "Liste condivise" });
  await shared.getByRole("button", { name: "Serate" }).click();
  await expect(shared.getByRole("status")).toHaveText("Aggiunto a «Serate».");
}

async function joinAsMarco(browser: Browser, invite: string) {
  const page = await (await browser.newContext()).newPage();
  await page.goto(invite);
  await page.getByRole("link", { name: "Accedi con TMDB per entrare" }).click();
  await page.getByRole("link", { name: "Log in as Marco" }).click();
  await page.getByRole("button", { name: "Entra nella lista" }).click();
  await expect(page).toHaveURL(/\/it\/lists\/shared\/[0-9a-f-]{36}$/);
  return page;
}

test("without a shared list, Stasera insieme isn't offered", async ({ page }) => {
  await page.goto("/it/tonight");
  await expect(page.getByLabel("Film a caso da")).toBeVisible();
  await expect(page.getByRole("option", { name: "Stasera insieme" })).toHaveCount(0);
});

test("draws only from the shared list, on the platforms both have", async ({ page, browser }) => {
  // Julia: a shared list with three films, and Disney Plus.
  await page.goto("/it/list");
  await page.getByRole("link", { name: "Accedi con TMDB" }).first().click();
  await page.getByRole("link", { name: "Approve" }).click();
  await page.goto("/it/lists/shared");
  await page.getByLabel("Nome della nuova lista condivisa").fill("Serate");
  await page.getByRole("button", { name: "Crea lista condivisa" }).click();
  const invite = await page.getByLabel("Link d'invito").inputValue();
  await savePlatforms(page, ["Disney Plus"]);
  for (const movie of [101, 102, 103]) await addToShared(page, movie);

  // Marco joins, without platforms yet: Julia's count alone.
  const marco = await joinAsMarco(browser, invite);
  await marco.goto("/it/tonight");
  await marco.getByLabel("Film a caso da").selectOption({ label: "Stasera insieme" });
  await marco.getByRole("radio", { name: "Serata intera" }).check();
  await marco.getByRole("button", { name: "Un film a caso" }).click();
  await expect(marco).toHaveURL(/source=together/);
  await expect(marco.getByRole("checkbox", { name: "Solo sulle piattaforme in comune: Disney Plus" })).toBeChecked();
  await expect(marco.getByText("Julia non ha ancora scelto")).toHaveCount(0);
  const draw = marco.getByRole("region", { name: "Estratto a caso" });
  await expect(draw.getByText("L'unico film adatto di «Serate».")).toBeVisible();
  await expect(draw.getByRole("link", { name: /La stella del mattino/ })).toBeVisible();
  // Suggestions come from the shared list too, with the platform they share.
  await expect(marco.getByText("Incluso in Disney Plus, 1 h 58 min")).toBeVisible();

  // Marco has only Netflix: nothing in common.
  await savePlatforms(marco, ["Netflix"]);
  await marco.goto("/it/tonight?time=long&source=together&seed=3");
  await expect(marco.getByText("Non avete piattaforme in comune.")).toBeVisible();
  await expect(marco.getByRole("checkbox", { name: /Solo sulle/ })).toHaveCount(0);
  // The time still counts: nothing in the list lasts 1 h 30 min at most.
  await marco.goto("/it/tonight?time=90&source=together&seed=3");
  await expect(marco.getByRole("region", { name: "Estratto a caso" }).getByText("Nessun film adatto nella lista condivisa. Prova con meno filtri.")).toBeVisible();
  await marco.goto("/it/tonight?time=120&source=together&seed=3&genre=1");
  await expect(marco.getByRole("region", { name: "Estratto a caso" }).getByRole("link", { name: /Notte d'ottobre/ })).toBeVisible();
  await marco.goto("/it/tonight?time=120&source=together&genre=3");
  await expect(marco.getByText("Tra i primi aggiunti alla lista condivisa, 1 h 35 min")).toBeVisible();

  // Julia, before Marco chose: now she sees what they share.
  await savePlatforms(marco, ["Netflix", "Disney Plus"]);
  await page.goto("/it/tonight?time=long&source=together&seed=5");
  await expect(page.getByRole("checkbox", { name: "Solo sulle piattaforme in comune: Disney Plus" })).toBeChecked();
  await expect(page.getByRole("region", { name: "Estratto a caso" }).getByRole("link", { name: /La stella del mattino/ })).toBeVisible();
  // Never a film from outside the list, not even TMDB's.
  await expect(page.getByText(/da TMDB/)).toHaveCount(0);

  const results = await new AxeBuilder({ page }).withTags(axeTags).analyze();
  expect(results.violations).toEqual([]);
});
