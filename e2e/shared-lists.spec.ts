import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type Page } from "@playwright/test";

// Shared lists (ADR-0005), on the fake TMDB and an in-memory Postgres (e2e/fake-db.mjs). Julia makes the
// list, Marco joins it from the invite link in another browser: every login is a new account.

const axeTags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function login(page: Page, from = "/it/list") {
  await page.goto(from);
  await page.getByRole("link", { name: "Accedi con TMDB" }).first().click();
  await page.getByRole("link", { name: "Approve" }).click();
}

/** Julia makes a shared list and gets its invite link. */
async function createList(page: Page, name: string) {
  await login(page);
  await page.goto("/it/lists/shared");
  await page.getByLabel("Nome della nuova lista condivisa").fill(name);
  await page.getByRole("button", { name: "Crea lista condivisa" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  return page.getByLabel("Link d'invito").inputValue();
}

/** Marco, in his own browser, opens the invite link and joins. */
async function joinAsMarco(browser: Browser, invite: string) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(invite);
  await page.getByRole("link", { name: "Accedi con TMDB per entrare" }).click();
  await page.getByRole("link", { name: "Log in as Marco" }).click();
  await expect(page).toHaveURL(/\/it\/join\//);
  await page.getByRole("button", { name: "Entra nella lista" }).click();
  await expect(page).toHaveURL(/\/it\/lists\/shared\/[0-9a-f-]{36}$/);
  return page;
}

test("without login, the shared lists send to La mia lista", async ({ page }) => {
  await page.goto("/it/lists/shared");
  await expect(page).toHaveURL(/\/it\/list$/);
});

test("two accounts fill the same list, then one leaves", async ({ page, browser }) => {
  const invite = await createList(page, "Da vedere insieme");
  expect(invite).toMatch(/^http:\/\/localhost:3100\/it\/join\/[A-Za-z0-9_-]{22}$/);
  await expect(page.getByText("Nella lista: Julia")).toBeVisible();
  await expect(page.getByText(/La lista è vuota/)).toBeVisible();

  // Julia adds a film from its page.
  await page.goto("/it/movie/101");
  await page.getByRole("button", { name: "Liste", exact: true }).click();
  const shared = page.getByRole("region", { name: "Liste condivise" });
  const toggle = shared.getByRole("button", { name: "Da vedere insieme" });
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(shared.getByRole("status")).toHaveText("Aggiunto a «Da vedere insieme».");

  // Marco sees the list before joining, then joins and finds Julia's film.
  const marco = await joinAsMarco(browser, invite);
  await expect(marco.getByRole("heading", { level: 1, name: "Da vedere insieme" })).toBeVisible();
  await expect(marco.getByText("Nella lista: Julia, Marco")).toBeVisible();
  await expect(marco.getByRole("link", { name: /La stella del mattino/ })).toBeVisible();
  await expect(marco.getByText("Aggiunto da Julia")).toBeVisible();

  // Marco adds one too; Julia sees it.
  await marco.goto("/it/movie/102");
  await marco.getByRole("button", { name: "Liste", exact: true }).click();
  await marco.getByRole("region", { name: "Liste condivise" }).getByRole("button", { name: "Da vedere insieme" }).click();
  await expect(marco.getByRole("region", { name: "Liste condivise" }).getByRole("status")).toHaveText("Aggiunto a «Da vedere insieme».");
  // Julia: a dot in the menu and on the list, "Aggiunto di recente" on Marco's film only.
  await page.goto("/it/lists/shared");
  const nav = page.getByRole("navigation", { name: "Navigazione principale" });
  await expect(nav.getByRole("link", { name: "La mia lista (un film nuovo nelle liste condivise)" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Condivise (un film nuovo nelle liste condivise)" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Da vedere insieme/ })).toContainText("1 nuovo");
  await expect(page.getByRole("link", { name: /Da vedere insieme/ })).toContainText("2 film · con Marco");
  await page.getByRole("link", { name: /Da vedere insieme/ }).click();
  await expect(page.getByText("Aggiunto da Marco")).toBeVisible();
  await expect(page.getByRole("link", { name: /\(Aggiunto di recente\)/ })).toHaveCount(1);
  await expect(page.getByRole("link", { name: /^Il giardino di sale \(Aggiunto di recente\)/ })).toBeVisible();
  // Opened: the dot goes away, the tag stays for a few days.
  await expect(nav.getByRole("link", { name: "La mia lista", exact: true })).toBeVisible();
  await page.goto("/it/lists/shared");
  await expect(page.getByRole("link", { name: /Da vedere insieme/ })).not.toContainText("nuovo");
  await page.getByRole("link", { name: /Da vedere insieme/ }).click();
  await expect(page.getByRole("link", { name: /\(Aggiunto di recente\)/ })).toHaveCount(1);

  // Julia takes Marco's film out.
  const title = await page.getByRole("button", { name: /^Togli dalla lista: / }).first().getAttribute("aria-label");
  await page.getByRole("button", { name: title! }).click();
  await expect(page.getByTestId("list-announcer")).toHaveText(/tolto dalla lista/);
  await expect(page.getByRole("button", { name: /^Togli dalla lista: / })).toHaveCount(1);

  // Marco leaves: the list stays to Julia, without him.
  await marco.goto(page.url());
  await marco.getByRole("button", { name: "Esci dalla lista" }).click();
  await expect(marco.getByText("Uscire da «Da vedere insieme»?")).toBeVisible();
  await marco.getByRole("button", { name: "Sì, esci" }).click();
  await expect(marco).toHaveURL(/\/it\/lists\/shared$/);
  await expect(marco.getByText("Non sei ancora in nessuna lista condivisa.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Nella lista: Julia")).toBeVisible();
  await expect(page.getByText(/Marco/)).toHaveCount(0);
  await marco.context().close();
});

test("a new invite link stops the old one", async ({ page, browser }) => {
  const old = await createList(page, "Solo con il link nuovo");
  await page.getByRole("button", { name: "Nuovo link" }).click();
  await expect(page.getByText("Nuovo link pronto: quello vecchio non funziona più.")).toBeVisible();
  const fresh = await page.getByLabel("Link d'invito").inputValue();
  expect(fresh).not.toBe(old);

  const context = await browser.newContext();
  const stranger = await context.newPage();
  await stranger.goto(old);
  await expect(stranger.getByText(/^Questo invito non è valido/)).toBeVisible();
  await stranger.goto(fresh);
  await expect(stranger.getByText("Solo con il link nuovo")).toBeVisible();
  await context.close();
});

test("someone outside the list can't open it, and a bad invite says so", async ({ page, browser }) => {
  await createList(page, "Privata");
  const address = page.url();
  const context = await browser.newContext();
  const other = await context.newPage();
  await login(other);
  const response = await other.goto(address);
  expect(response?.status()).toBe(404);
  await other.goto("/it/join/AAAAAAAAAAAAAAAAAAAAAA");
  await expect(other.getByText(/^Questo invito non è valido/)).toBeVisible();
  await context.close();
});

test("someone already in the list goes from the invite straight to it", async ({ page }) => {
  const invite = await createList(page, "Già dentro");
  const address = page.url();
  await page.goto(invite);
  await expect(page).toHaveURL(address);
});

for (const width of [1280, 390]) {
  test(`the shared lists pages pass axe at ${width}px`, async ({ page, browser }) => {
    await page.setViewportSize({ width, height: 800 });
    const invite = await createList(page, "Lista per axe");
    const list = page.url();
    // The invite page as someone not yet in the list, who hasn't logged in.
    const context = await browser.newContext({ viewport: { width, height: 800 } });
    const guest = await context.newPage();
    const visits: [Page, string][] = [
      [page, list],
      [page, list.replace("/it/", "/pl/")],
      [page, "/it/lists/shared"],
      [page, "/pl/lists/shared"],
      [page, "/it/movie/103"],
      [guest, invite],
      [guest, invite.replace("/it/", "/pl/")],
    ];
    for (const [page, path] of visits) {
      await page.goto(path);
      if (path.includes("movie")) await page.getByRole("button", { name: "Liste", exact: true }).click();
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.getByText(/Carico|Wczytuję/)).toHaveCount(0);
      const results = await new AxeBuilder({ page }).withTags(axeTags).analyze();
      expect(results.violations, path).toEqual([]);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, path).toBeLessThanOrEqual(0);
    }
    await context.close();
  });
}
