import { describe, expect, it } from "vitest";
import { groupByDay, parseDay, releasesIn, weekDays, weekLinks, weekStart, weeksAhead } from "./releases";

const today = "2026-12-13"; // a Sunday

describe("weeks", () => {
  it("start on Monday", () => {
    expect(weekStart("2026-12-13")).toBe("2026-12-07");
    expect(weekStart("2026-12-14")).toBe("2026-12-14");
    expect(weekDays("2026-12-28")).toEqual(["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"]);
  });
});

describe("parseDay", () => {
  it("keeps a day from this week to 12 weeks on", () => {
    expect(parseDay("2026-12-08", today)).toBe("2026-12-08");
    expect(parseDay("2027-03-07", today)).toBe("2027-03-07");
  });

  it("falls back to today for anything else", () => {
    for (const value of [undefined, "", "domani", "2026-02-30", "2026-12-06", "2027-03-08", ["x"]]) {
      expect(parseDay(value, today)).toBe(today);
    }
  });
});

describe("weekLinks", () => {
  it("stops at this week and at the last one", () => {
    expect(weekLinks(today, today)).toEqual({ previous: null, next: "2026-12-14" });
    expect(weekLinks("2026-12-16", today)).toEqual({ previous: "2026-12-07", next: "2026-12-21" });
    const lastMonday = "2027-03-01";
    expect(weekLinks(lastMonday, today).next).toBeNull();
    expect(weeksAhead).toBe(12);
  });
});

describe("releasesIn", () => {
  const dates = [
    {
      iso_3166_1: "IT",
      release_dates: [
        { type: 1, release_date: "2026-12-15T00:00:00.000Z" },
        { type: 3, release_date: "2026-12-18T00:00:00.000Z" },
        { type: 2, release_date: "2026-12-17T00:00:00.000Z" },
        { type: 4, release_date: "2027-02-01T00:00:00.000Z" },
      ],
    },
    { iso_3166_1: "US", release_dates: [{ type: 4, release_date: "2026-12-16T00:00:00.000Z" }] },
  ];

  it("takes the first cinema and digital day in Italy within the span", () => {
    expect(releasesIn(dates, "IT", "2026-12-14", "2026-12-20")).toEqual([{ kind: "cinema", day: "2026-12-17" }]);
    expect(releasesIn(dates, "IT", "2027-01-26", "2027-02-01")).toEqual([{ kind: "digital", day: "2027-02-01" }]);
    expect(releasesIn(undefined, "IT", "2026-12-14", "2026-12-20")).toEqual([]);
  });
});

describe("groupByDay", () => {
  it("gives every day of the week, cinema first, empty days included", () => {
    const days = weekDays("2026-12-14");
    const groups = groupByDay(
      [
        { movie: 2, kind: "digital", day: "2026-12-17" },
        { movie: 1, kind: "cinema", day: "2026-12-17" },
        { movie: 3, kind: "cinema", day: "2027-01-01" },
      ],
      days,
    );
    expect(groups.map((group) => group.day)).toEqual(days);
    expect(groups[3].releases.map((release) => release.movie)).toEqual([1, 2]);
    expect(groups[0].releases).toEqual([]);
  });
});
