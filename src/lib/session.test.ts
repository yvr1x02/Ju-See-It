import { describe, expect, it } from "vitest";
import { encodeSession, isSameOrigin, parseSession, safeReturnPath } from "./session";

describe("session cookie", () => {
  it("round-trips account and session id", () => {
    const session = { accountId: 548, sessionId: "79191836ddaa0da3df76a5ffef6f07ad6ab0c641" };
    expect(parseSession(encodeSession(session))).toEqual(session);
  });

  it("refuses anything malformed", () => {
    expect(parseSession(undefined)).toBeNull();
    expect(parseSession("")).toBeNull();
    expect(parseSession("abc.79191836ddaa0da3df76a5ffef6f07ad")).toBeNull();
    expect(parseSession("548.short")).toBeNull();
    expect(parseSession("548.79191836ddaa0da3df76a5ffef6f07ad;x=1")).toBeNull();
  });
});

describe("safeReturnPath", () => {
  it("keeps a path of the app in the same language", () => {
    expect(safeReturnPath("/it/movie/101", "it")).toBe("/it/movie/101");
    expect(safeReturnPath("/it", "it")).toBe("/it");
  });

  it("never leaves the site", () => {
    expect(safeReturnPath("https://evil.example", "it")).toBe("/it/list");
    expect(safeReturnPath("//evil.example/it/", "it")).toBe("/it/list");
    expect(safeReturnPath("/it/\\evil", "it")).toBe("/it/list");
    expect(safeReturnPath("/en/list", "it")).toBe("/it/list");
    expect(safeReturnPath(null, "pl")).toBe("/pl/list");
  });
});

describe("isSameOrigin", () => {
  it("accepts only this site's own origin", () => {
    expect(isSameOrigin("http://localhost:3100", "http://localhost:3100/api/auth/logout")).toBe(true);
    expect(isSameOrigin("https://evil.example", "http://localhost:3100/api/auth/logout")).toBe(false);
    expect(isSameOrigin(null, "http://localhost:3100/api/auth/logout")).toBe(false);
    expect(isSameOrigin("null", "http://localhost:3100/api/auth/logout")).toBe(false);
  });
});
