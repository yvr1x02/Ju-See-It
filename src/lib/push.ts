// Notifications (ADR-0009), the pure part: what a browser may subscribe with, and when the Christmas one leaves.

/** What the service worker (public/sw.js) receives. `badge` is the number on the app's icon. */
export type PushMessage = { title: string; body: string; url: string; tag: string; badge?: number };

export type PushSubscriptionKeys = { endpoint: string; p256dh: string; auth: string };

/** The browsers' own push services: the server never posts to any other address a client may send. */
const pushHosts = [/\.push\.apple\.com$/, /^fcm\.googleapis\.com$/, /\.push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/];

export function isPushEndpoint(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 1024) return false;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  return url.protocol === "https:" && !url.port && !url.username && !url.password && pushHosts.some((host) => host.test(url.hostname));
}

const isKey = (value: unknown, bytes: number): value is string =>
  typeof value === "string" && /^[A-Za-z0-9_-]+$/.test(value) && value.length === Math.ceil((bytes * 4) / 3);

/** A browser's `PushSubscription.toJSON()`, or null when something is off. */
export function parsePushSubscription(value: unknown): PushSubscriptionKeys | null {
  const { endpoint, keys } = (value ?? {}) as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
  // Some browsers pad the base64url keys with "=".
  const p256dh = typeof keys?.p256dh === "string" ? keys.p256dh.replace(/=+$/, "") : null;
  const auth = typeof keys?.auth === "string" ? keys.auth.replace(/=+$/, "") : null;
  if (!isPushEndpoint(endpoint) || !isKey(p256dh, 65) || !isKey(auth, 16)) return null;
  return { endpoint, p256dh, auth };
}

/**
 * The Christmas notification: from 9:00 on 24 December to the end of the 25th, in Italy (UTC+1 in winter).
 * `ttl`: for how many seconds a phone that is off may still receive it, so it never arrives after Christmas.
 */
export function christmasWindow(now: Date): { year: number; ttl: number } | null {
  const year = now.getUTCFullYear();
  const start = Date.UTC(year, 11, 24, 8);
  const end = Date.UTC(year, 11, 25, 23);
  if (now.getTime() < start || now.getTime() >= end) return null;
  return { year, ttl: Math.floor((end - now.getTime()) / 1000) };
}

/** Whether the phone's Home already asked about notifications: a plain cookie, like the other preferences. */
export const pushAskedCookie = "push-asked";

export function wasPushAsked(cookieHeader: string): boolean {
  return cookieHeader.split(";").some((part) => part.trim() === `${pushAskedCookie}=1`);
}

export function pushAskedCookieString(secure: boolean): string {
  return `${pushAskedCookie}=1; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax${secure ? "; secure" : ""}`;
}
