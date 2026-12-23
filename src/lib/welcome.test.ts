import { describe, expect, it } from "vitest";
import { christmasSeenCookie, hasBeenWelcomed, isChristmas, lilyToShow, welcomedCookie } from "./welcome";

describe("welcome", () => {
  it("is shown when the cookie is missing", () => {
    expect(hasBeenWelcomed("")).toBe(false);
    expect(hasBeenWelcomed("NEXT_LOCALE=it; platforms=8,119")).toBe(false);
    expect(hasBeenWelcomed("notwelcomed=1")).toBe(false);
    expect(hasBeenWelcomed("welcomed=0")).toBe(false);
  });

  it("is not shown again once the cookie is set", () => {
    expect(hasBeenWelcomed("welcomed=1")).toBe(true);
    expect(hasBeenWelcomed("NEXT_LOCALE=it; welcomed=1; platforms=8")).toBe(true);
  });

  it("writes a long-lived cookie for the whole site, secure only over https", () => {
    expect(welcomedCookie(true)).toMatch(/^welcomed=1; path=\/; max-age=\d+; samesite=lax; secure$/);
    expect(welcomedCookie(false)).not.toContain("secure");
  });
});

describe("Christmas lily", () => {
  // Built from local parts: the days are those of the browser's time zone.
  const eve = new Date(2026, 11, 24, 0, 0);
  const endOfChristmas = new Date(2026, 11, 25, 23, 59);

  it("comes only on 24 and 25 December", () => {
    expect(isChristmas(new Date(2026, 11, 23, 23, 59))).toBe(false);
    expect(isChristmas(eve)).toBe(true);
    expect(isChristmas(endOfChristmas)).toBe(true);
    expect(isChristmas(new Date(2026, 11, 26, 0, 0))).toBe(false);
    expect(isChristmas(new Date(2026, 10, 24, 12, 0))).toBe(false);
  });

  it("is shown once a year, also to who has already seen the first lily", () => {
    expect(lilyToShow("welcomed=1", eve)).toBe("christmas");
    expect(lilyToShow("welcomed=1; christmas=2026", endOfChristmas)).toBeNull();
    expect(lilyToShow("welcomed=1; christmas=2026", new Date(2027, 11, 24, 9, 0))).toBe("christmas");
  });

  it("leaves the other days as they were", () => {
    const day = new Date(2026, 11, 23, 12, 0);
    expect(lilyToShow("", day)).toBe("welcome");
    expect(lilyToShow("welcomed=1", day)).toBeNull();
  });

  it("writes the year in its cookie", () => {
    expect(christmasSeenCookie(eve, true)).toMatch(/^christmas=2026; path=\/; max-age=\d+; samesite=lax; secure$/);
    expect(christmasSeenCookie(eve, false)).not.toContain("secure");
  });
});
