import { describe, expect, it } from "vitest";
import { christmasSeenCookie, hasBeenWelcomed, lilyToShow, welcomedCookie } from "./welcome";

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
  it("is shown on any day, also to who has already seen the first lily", () => {
    expect(lilyToShow("")).toBe("christmas");
    expect(lilyToShow("welcomed=1; platforms=8")).toBe("christmas");
  });

  it("is not shown again once seen", () => {
    expect(lilyToShow("welcomed=1; christmas=1")).toBeNull();
    expect(lilyToShow("christmas=1")).toBe("welcome");
  });

  it("writes a long-lived cookie, secure only over https", () => {
    expect(christmasSeenCookie(true)).toMatch(/^christmas=1; path=\/; max-age=\d+; samesite=lax; secure$/);
    expect(christmasSeenCookie(false)).not.toContain("secure");
  });
});
