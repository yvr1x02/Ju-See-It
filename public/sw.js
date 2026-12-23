// The app's service worker, only for notifications (ADR-0009): no "fetch" handler, so pages and data never pass
// through it. Plain JavaScript, served as is: `payload` is PushMessage in src/lib/push.ts.

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data?.json() ?? {};
  } catch {
    // An unreadable message still has to show something: Safari takes the permission away from silent pushes.
  }
  event.waitUntil(show(payload));
});

async function show(payload) {
  await self.registration.showNotification(payload.title || "Ju saw it?", {
    body: payload.body || "",
    icon: "/icons/icon-192.png",
    tag: payload.tag,
    data: { url: payload.url || "/" },
  });
  if (!payload.badge || !("setAppBadge" in self.navigator)) return;
  // With the app already in front there is nothing to call back to.
  const pages = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  if (pages.some((page) => page.visibilityState === "visible")) return;
  await self.navigator.setAppBadge(payload.badge).catch(() => {});
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(open(new URL(event.notification.data?.url || "/", self.location.origin).href));
});

async function open(url) {
  const [page] = await self.clients.matchAll({ type: "window" });
  if (page) {
    try {
      await page.navigate(url);
      await page.focus();
      return;
    } catch {
      // The page can't be moved from here: a new window instead.
    }
  }
  await self.clients.openWindow(url);
}
