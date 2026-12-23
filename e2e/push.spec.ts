import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// Notifications (ADR-0009). No push service here: subscribing is replaced in the page, and Chrome's own tools
// deliver the message to the real service worker.

const endpoint = "https://web.push.apple.com/e2e-device";

async function login(page: Page) {
  await page.goto("/it/list");
  await page.getByRole("link", { name: "Accedi con TMDB" }).first().click();
  await page.getByRole("link", { name: "Approve" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "La mia lista" })).toBeVisible();
}

/** The person says yes, and the browser subscribes. The key is not a real one, so the server never writes to Apple. */
async function fakeSubscription(page: Page, { installed = false } = {}) {
  await page.addInitScript(
    ({ endpoint, installed }) => {
      let current: unknown = null;
      let permission = "default";
      const subscription = {
        endpoint,
        toJSON: () => ({ endpoint, keys: { p256dh: "B".repeat(87), auth: "a".repeat(22) } }),
        unsubscribe: async () => {
          current = null;
          return true;
        },
      };
      Object.defineProperty(Notification, "permission", { get: () => permission });
      Notification.requestPermission = async () => (permission = "granted") as NotificationPermission;
      PushManager.prototype.subscribe = async () => (current = subscription) as unknown as PushSubscription;
      PushManager.prototype.getSubscription = async () => current as PushSubscription | null;
      if (installed) Object.defineProperty(navigator, "standalone", { value: true });
    },
    { endpoint, installed },
  );
}

test("Preferenze turns notifications on and off for this device", async ({ page }) => {
  await fakeSubscription(page);
  await login(page);
  await page.goto("/it/settings");
  const section = page.getByRole("region", { name: "Notifiche" });
  const saved = page.waitForResponse((response) => response.url().endsWith("/api/push") && response.request().method() === "POST");
  await section.getByRole("button", { name: "Attiva le notifiche" }).click();
  expect((await saved).status()).toBe(201);
  await expect(section.getByText("Le notifiche sono attive su questo dispositivo.")).toBeVisible();
  const removed = page.waitForResponse((response) => response.url().endsWith("/api/push") && response.request().method() === "DELETE");
  await section.getByRole("button", { name: "Disattiva" }).click();
  expect((await removed).status()).toBe(200);
  await expect(section.getByRole("button", { name: "Attiva le notifiche" })).toBeVisible();
});

test("without login Preferenze says what is needed", async ({ page }) => {
  await page.goto("/it/settings");
  await expect(page.getByRole("region", { name: "Notifiche" }).getByRole("button")).toHaveCount(0);
});

test("the installed app asks on the Home once, without giving the surprise away", async ({ page }) => {
  await fakeSubscription(page, { installed: true });
  await login(page);
  await page.goto("/it");
  const question = page.getByRole("region", { name: "Vuoi le notifiche?" });
  await expect(question).toBeVisible();
  await expect(question).not.toContainText(/sorpresa|natale/i);
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
  await question.getByRole("button", { name: "Non ora" }).click();
  await expect(question).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("link", { name: "Cosa guardo stasera?" })).toBeVisible();
  await page.waitForTimeout(500);
  await expect(question).toHaveCount(0);
});

test("in a browser tab the Home doesn't ask", async ({ page }) => {
  await fakeSubscription(page);
  await login(page);
  await page.goto("/it");
  await expect(page.getByRole("link", { name: "Cosa guardo stasera?" })).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page.getByRole("region", { name: "Vuoi le notifiche?" })).toHaveCount(0);
});

test("the service worker shows the notification that arrives", async ({ page, context, baseURL }) => {
  await context.grantPermissions(["notifications"], { origin: baseURL });
  await page.goto("/it");
  const cdp = await context.newCDPSession(page);
  const registrationId = new Promise<string>((resolve) => {
    cdp.on("ServiceWorker.workerRegistrationUpdated", ({ registrations }) => {
      if (registrations[0]) resolve(registrations[0].registrationId);
    });
  });
  await cdp.send("ServiceWorker.enable");
  await page.evaluate(async () => {
    await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;
  });
  await cdp.send("ServiceWorker.deliverPushMessage", {
    origin: baseURL!,
    registrationId: await registrationId,
    data: JSON.stringify({ title: "Ciao", body: "Prova", url: "/it", tag: "e2e", badge: 1 }),
  });
  const shown = () =>
    page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      return (await registration.getNotifications()).map(({ title, body, tag, data }) => ({ title, body, tag, data }));
    });
  await expect.poll(shown).toEqual([{ title: "Ciao", body: "Prova", tag: "e2e", data: { url: "/it" } }]);
  // Coming back to the app takes it away.
  await page.reload();
  await expect.poll(shown).toEqual([]);
});

test("the Christmas notification opens the app with the lily to be seen again", async ({ page, context }) => {
  await context.addCookies([{ name: "christmas", value: "2026", domain: "localhost", path: "/" }]);
  await page.goto("/api/push/open?locale=pl");
  await expect(page).toHaveURL(/\/pl$/);
  expect((await context.cookies()).some((cookie) => cookie.name === "christmas")).toBe(false);
});

test("the server refuses strangers and addresses that aren't a push service", async ({ page, request, baseURL }) => {
  expect((await request.get("/api/push")).status()).toBe(401);
  const origin = { Origin: baseURL! };
  expect((await request.post("/api/push", { headers: origin, data: {} })).status()).toBe(401);
  await login(page);
  const status = await page.evaluate(async () => {
    const subscription = { endpoint: "https://localhost/steal", keys: { p256dh: "B".repeat(87), auth: "a".repeat(22) } };
    return (await fetch("/api/push", { method: "POST", body: JSON.stringify({ subscription, locale: "it" }) })).status;
  });
  expect(status).toBe(400);
});
