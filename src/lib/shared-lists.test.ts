import { describe, expect, it } from "vitest";
import { cleanListName, isInviteCode, isMovieId, isRecentlyAdded, isSharedListId, newInviteCode, sharedListNews, sharedListPage } from "./shared-lists";

describe("shared lists, without the database", () => {
  it("makes invite codes that can't be guessed and recognises them", () => {
    const code = newInviteCode();
    expect(isInviteCode(code)).toBe(true);
    expect(newInviteCode()).not.toBe(code);
    expect(newInviteCode(() => new Uint8Array(16))).toBe("AAAAAAAAAAAAAAAAAAAAAA");
    expect(isInviteCode("short")).toBe(false);
    expect(isInviteCode(`${code.slice(0, 21)}/`)).toBe(false);
    expect(isInviteCode(undefined)).toBe(false);
  });

  it("accepts only UUIDs as list ids", () => {
    expect(isSharedListId("0b9c6c1e-3f7a-4c6e-9d1a-2b3c4d5e6f70")).toBe(true);
    expect(isSharedListId("8001")).toBe(false);
    expect(isSharedListId("0B9C6C1E-3F7A-4C6E-9D1A-2B3C4D5E6F70")).toBe(false);
  });

  it("cleans the list name", () => {
    expect(cleanListName("  Da   vedere\tinsieme ")).toBe("Da vedere insieme");
    expect(cleanListName("   ")).toBeNull();
    expect(cleanListName("x".repeat(61))).toBeNull();
    expect(cleanListName("x".repeat(60))).toBe("x".repeat(60));
    expect(cleanListName(42)).toBeNull();
  });

  it("checks film ids", () => {
    expect(isMovieId(101)).toBe(true);
    for (const value of [0, -1, 1.5, "101", 2 ** 31, null]) expect(isMovieId(value)).toBe(false);
  });

  it("keeps the page within the pages that exist", () => {
    expect(sharedListPage(undefined, 0)).toEqual({ page: 1, pages: 1 });
    expect(sharedListPage("2", 45)).toEqual({ page: 2, pages: 3 });
    expect(sharedListPage("9", 45)).toEqual({ page: 3, pages: 3 });
    expect(sharedListPage("abc", 45)).toEqual({ page: 1, pages: 3 });
    expect(sharedListPage(["2", "3"], 45)).toEqual({ page: 2, pages: 3 });
  });

  it("tags as recent the films the others added after the last visit or in the last 7 days", () => {
    const now = new Date("2026-12-16T12:00:00+01:00");
    const viewer = { accountId: 1, seenAt: new Date("2026-12-01T20:00:00+01:00") };
    const day = (date: string) => new Date(`${date}T10:00:00+01:00`);
    expect(isRecentlyAdded({ addedById: 2, addedAt: day("2026-12-05") }, viewer, now)).toBe(true); // after the last visit
    expect(isRecentlyAdded({ addedById: 2, addedAt: day("2026-11-30") }, viewer, now)).toBe(false);
    expect(isRecentlyAdded({ addedById: 1, addedAt: day("2026-12-15") }, viewer, now)).toBe(false); // one's own
    expect(isRecentlyAdded({ addedById: null, addedAt: day("2026-12-15") }, viewer, now)).toBe(true); // someone who left
    // Opened today: what came in the last 7 days keeps the tag, what is older loses it.
    const today = { accountId: 1, seenAt: now };
    expect(isRecentlyAdded({ addedById: 2, addedAt: day("2026-12-10") }, today, now)).toBe(true);
    expect(isRecentlyAdded({ addedById: 2, addedAt: day("2026-12-08") }, today, now)).toBe(false);
  });

  it("adds up the news of all the lists", () => {
    expect(sharedListNews([])).toBe(0);
    expect(sharedListNews([{ news: 2 }, { news: 0 }, { news: 1 }])).toBe(3);
  });
});
