import { describe, expect, it } from "vitest";
import { isResumablePath, parseResume, readResume, resumeCookieString, resumeTarget, serializeResume } from "./resume";

describe("resume", () => {
  it("accepts only the app's own pages, with their language", () => {
    expect(isResumablePath("/it")).toBe(true);
    expect(isResumablePath("/pl/list?tab=rated&page=2")).toBe(true);
    expect(isResumablePath("/es/movie/12-la-stella")).toBe(true);
    expect(isResumablePath("/")).toBe(false);
    expect(isResumablePath("/fr/list")).toBe(false);
    expect(isResumablePath("/italy")).toBe(false);
    expect(isResumablePath("//evil.example/it")).toBe(false);
    expect(isResumablePath("/it//evil.example")).toBe(false);
    expect(isResumablePath("/it/\\evil")).toBe(false);
    expect(isResumablePath("https://evil.example/it")).toBe(false);
    expect(isResumablePath("/api/auth/logout")).toBe(false);
    expect(isResumablePath(`/it/${"a".repeat(600)}`)).toBe(false);
  });

  it("round-trips the address and the offset through the cookie", () => {
    const point = { path: "/it/list?tab=watchlist&page=3", y: 1840 };
    expect(parseResume(serializeResume(point))).toEqual(point);
    expect(readResume(`lang=it; ${resumeCookieString(point, false).split(";")[0]}; welcomed=1`)).toEqual(point);
    expect(serializeResume({ path: "/it", y: -12.4 })).toBe("0:%2Fit");
  });

  it("ignores a broken or tampered cookie", () => {
    expect(parseResume(undefined)).toBeNull();
    expect(parseResume("")).toBeNull();
    expect(parseResume("abc:%2Fit")).toBeNull();
    expect(parseResume("10:%E0%A4%A")).toBeNull();
    expect(parseResume("10:%2F%2Fevil.example")).toBeNull();
    expect(parseResume("-5:%2Fit")).toBeNull();
    expect(readResume("welcomed=1")).toBeNull();
  });

  it("writes a long-lived cookie for the whole site, secure only over https", () => {
    expect(resumeCookieString({ path: "/it", y: 0 }, true)).toMatch(/^resume=0:%2Fit; path=\/; max-age=\d+; samesite=lax; secure$/);
    expect(resumeCookieString({ path: "/it", y: 0 }, false)).not.toContain("secure");
  });

  it("redirects only when the app starts on its start address", () => {
    const point = { path: "/it/list?page=2", y: 900 };
    expect(resumeTarget("/", false, point)).toBe("/it/list?page=2");
    expect(resumeTarget("/it", false, point)).toBe("/it/list?page=2");
    expect(resumeTarget("/", true, point)).toBeNull();
    expect(resumeTarget("/it/movie/5", false, point)).toBeNull();
    expect(resumeTarget("/", false, null)).toBeNull();
    // Already there: the page opens as asked, and the browser scrolls back on its own (resume-position.tsx).
    expect(resumeTarget("/it", false, { path: "/it", y: 300 })).toBeNull();
    expect(resumeTarget("/", false, { path: "/it", y: 300 })).toBe("/it");
  });
});
