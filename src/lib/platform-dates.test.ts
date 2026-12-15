import { describe, expect, it } from "vitest";
import { filmsToCheck, leavingSoon, myPlatformsDigest, newOnMyPlatforms, platformOfService, type StreamingOption } from "./platform-dates";

const now = new Date("2026-12-15T10:00:00Z");
const seconds = (iso: string) => Date.parse(iso) / 1000;
const netflix = { id: 8, name: "Netflix" };
const disney = { id: 337, name: "Disney Plus" };
const raiplay = { id: 222, name: "Rai Play" };

const option = (service: string, extra: Partial<StreamingOption> = {}): StreamingOption => ({
  service: { id: service, name: service },
  type: "subscription",
  expiresSoon: false,
  availableSince: seconds("2025-01-01T00:00:00Z"),
  ...extra,
});

describe("platformOfService", () => {
  it("knows Streaming Availability's ids", () => {
    expect(platformOfService({ id: "netflix", name: "Netflix" }, [disney, netflix])).toEqual(netflix);
    expect(platformOfService({ id: "disney", name: "Disney+" }, [disney])).toEqual(disney);
  });

  it("matches the others by name", () => {
    expect(platformOfService({ id: "raiplay", name: "RaiPlay" }, [raiplay])).toEqual(raiplay);
  });

  it("is null when the platform isn't the user's", () => {
    expect(platformOfService({ id: "netflix", name: "Netflix" }, [disney])).toBeNull();
    expect(platformOfService({ id: "other", name: "Other" }, [disney])).toBeNull();
  });
});

describe("leavingSoon", () => {
  it("lists the films leaving the user's platforms, soonest first", () => {
    const result = leavingSoon(
      ["a", "b", "c"],
      [
        [option("netflix", { expiresOn: seconds("2026-12-31T00:00:00Z"), expiresSoon: true })],
        [option("disney", { expiresOn: seconds("2026-12-20T00:00:00Z"), expiresSoon: true })],
        [option("netflix", { expiresSoon: true })],
      ],
      [netflix, disney],
      now,
    );
    expect(result.map((entry) => [entry.movie, entry.platform.id, entry.until?.toISOString().slice(0, 10) ?? null])).toEqual([
      ["b", 337, "2026-12-20"],
      ["a", 8, "2026-12-31"],
      ["c", 8, null],
    ]);
  });

  it("leaves out what isn't leaving soon, isn't the user's or stays on another platform of theirs", () => {
    const result = leavingSoon(
      ["far", "theirs", "stays", "rent", "today"],
      [
        [option("netflix", { expiresOn: seconds("2027-03-01T00:00:00Z") })],
        [option("prime", { expiresOn: seconds("2026-12-20T00:00:00Z"), expiresSoon: true })],
        [option("netflix", { expiresOn: seconds("2026-12-20T00:00:00Z"), expiresSoon: true }), option("disney")],
        [option("netflix", { type: "rent", expiresOn: seconds("2026-12-20T00:00:00Z"), expiresSoon: true })],
        [option("netflix", { expiresOn: seconds("2026-12-15T00:00:00Z"), expiresSoon: true })],
      ],
      [netflix, disney],
      now,
    );
    // The last day to watch is today: still worth showing.
    expect(result.map((entry) => entry.movie)).toEqual(["today"]);
  });
});

describe("newOnMyPlatforms", () => {
  it("lists the films that arrived in the last two weeks, newest first", () => {
    const result = newOnMyPlatforms(
      ["old", "new", "newer", "theirs"],
      [
        [option("netflix")],
        [option("netflix", { availableSince: seconds("2026-12-05T00:00:00Z") })],
        [option("disney", { availableSince: seconds("2026-12-13T00:00:00Z") })],
        [option("prime", { availableSince: seconds("2026-12-13T00:00:00Z") })],
      ],
      [netflix, disney],
      now,
    );
    expect(result.map((entry) => [entry.movie, entry.platform.id, entry.since.toISOString().slice(0, 10)])).toEqual([
      ["newer", 337, "2026-12-13"],
      ["new", 8, "2026-12-05"],
    ]);
  });

  it("doesn't count a film that was already on another of the user's platforms", () => {
    const result = newOnMyPlatforms(
      ["a"],
      [[option("netflix", { availableSince: seconds("2026-12-13T00:00:00Z") }), option("disney")]],
      [netflix, disney],
      now,
    );
    expect(result).toEqual([]);
  });
});

describe("filmsToCheck", () => {
  it("puts the watchlist first, without repeats, up to the limit", () => {
    expect(filmsToCheck([1, 2], [2, 3, 4], 3)).toEqual([1, 2, 3]);
  });
});

describe("myPlatformsDigest", () => {
  it("puts leaving first, then new, then available, each film once", () => {
    const film = (id: number) => ({ id });
    const items = myPlatformsDigest(
      [{ movie: film(1), platform: netflix, until: null }],
      [{ movie: film(2), platform: disney, since: now }, { movie: film(1), platform: disney, since: now }],
      [{ movie: film(3), platform: netflix }, { movie: film(2), platform: disney }],
    );
    expect(items.map((item) => [item.kind, item.movie.id])).toEqual([
      ["leaving", 1],
      ["new", 2],
      ["available", 3],
    ]);
  });

  it("stops at the limit", () => {
    const available = [1, 2, 3].map((id) => ({ movie: { id }, platform: netflix }));
    expect(myPlatformsDigest([], [], available, 2)).toHaveLength(2);
  });
});
