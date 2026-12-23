import { describe, expect, it } from "vitest";
import { christmasWindow, isPushEndpoint, parsePushSubscription, pushAskedCookieString, wasPushAsked } from "./push";

const apple = "https://web.push.apple.com/QOexample";
const keys = { p256dh: "B".repeat(87), auth: "a".repeat(22) };

describe("push subscriptions", () => {
  it("accepts only the browsers' push services, over https", () => {
    expect(isPushEndpoint(apple)).toBe(true);
    expect(isPushEndpoint("https://fcm.googleapis.com/fcm/send/abc")).toBe(true);
    expect(isPushEndpoint("https://updates.push.services.mozilla.com/wpush/v2/abc")).toBe(true);
    for (const bad of [
      "http://web.push.apple.com/a",
      "https://web.push.apple.com:8443/a",
      "https://user:pw@web.push.apple.com/a",
      "https://web.push.apple.com.example.com/a",
      "https://evilpush.apple.com/a",
      "https://localhost/a",
      "not a url",
      null,
    ]) {
      expect(isPushEndpoint(bad), String(bad)).toBe(false);
    }
  });

  it("reads the browser's subscription, with or without padding", () => {
    expect(parsePushSubscription({ endpoint: apple, expirationTime: null, keys })).toEqual({ endpoint: apple, ...keys });
    expect(parsePushSubscription({ endpoint: apple, keys: { p256dh: `${keys.p256dh}=`, auth: `${keys.auth}==` } })).toEqual({ endpoint: apple, ...keys });
    expect(parsePushSubscription({ endpoint: apple })).toBeNull();
    expect(parsePushSubscription({ endpoint: apple, keys: { ...keys, auth: "short" } })).toBeNull();
    expect(parsePushSubscription(null)).toBeNull();
  });
});

describe("Christmas notification", () => {
  it("leaves from 9:00 on the 24th to the end of the 25th, Italian time", () => {
    expect(christmasWindow(new Date("2026-12-24T08:59:59+01:00"))).toBeNull();
    expect(christmasWindow(new Date("2026-12-24T09:00:00+01:00"))).toEqual({ year: 2026, ttl: 39 * 3600 });
    expect(christmasWindow(new Date("2026-12-25T23:59:00+01:00"))).toEqual({ year: 2026, ttl: 60 });
    expect(christmasWindow(new Date("2026-12-26T00:00:00+01:00"))).toBeNull();
    expect(christmasWindow(new Date("2026-11-24T12:00:00+01:00"))).toBeNull();
  });
});

describe("the question on the Home", () => {
  it("is remembered in a cookie", () => {
    expect(wasPushAsked("splashed=1")).toBe(false);
    expect(wasPushAsked(`a=b; ${pushAskedCookieString(true).split(";")[0]}`)).toBe(true);
    expect(pushAskedCookieString(false)).not.toContain("secure");
  });
});
