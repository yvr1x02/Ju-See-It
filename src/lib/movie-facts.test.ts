import { describe, expect, it } from "vitest";
import { certificationFor, inCinemaWindow, releasesFor, showtimeLinks, trailerFor, yearOf } from "./movie-facts";

const releaseDates = [
  {
    iso_3166_1: "IT",
    release_dates: [
      { certification: "", type: 4, release_date: "2025-03-01T00:00:00.000Z" },
      { certification: "VM14", type: 3, release_date: "2024-12-18T00:00:00.000Z" },
      { certification: "T", type: 1, release_date: "2024-09-01T00:00:00.000Z" },
    ],
  },
  { iso_3166_1: "US", release_dates: [{ certification: "R", type: 3, release_date: "2024-11-01T00:00:00.000Z" }] },
];

describe("certificationFor", () => {
  it("prefers the theatrical release of the country", () => {
    expect(certificationFor(releaseDates, "IT")).toBe("VM14");
    expect(certificationFor(releaseDates, "US")).toBe("R");
  });

  it("is null for a country without ratings", () => {
    expect(certificationFor(releaseDates, "PL")).toBeNull();
    expect(certificationFor(undefined, "IT")).toBeNull();
  });
});

describe("releasesFor", () => {
  it("gives the first cinema and digital dates", () => {
    expect(releasesFor(releaseDates, "IT")).toEqual([
      { kind: "cinema", date: "2024-12-18" },
      { kind: "digital", date: "2025-03-01" },
    ]);
  });
});

describe("trailerFor", () => {
  it("prefers an official YouTube trailer", () => {
    expect(
      trailerFor([
        { site: "YouTube", type: "Teaser", key: "t" },
        { site: "Vimeo", type: "Trailer", key: "v", official: true },
        { site: "YouTube", type: "Trailer", key: "u" },
        { site: "YouTube", type: "Trailer", key: "o", official: true },
      ]),
    ).toEqual({ key: "o", language: null });
  });

  it("keeps the trailer's language", () => {
    expect(trailerFor([{ site: "YouTube", type: "Trailer", key: "k", iso_639_1: "it" }])).toEqual({ key: "k", language: "it" });
  });

  it("is null without YouTube videos", () => {
    expect(trailerFor([{ site: "Vimeo", type: "Trailer", key: "v" }])).toBeNull();
  });
});

describe("yearOf", () => {
  it("reads the year and ignores empty dates", () => {
    expect(yearOf("1994-06-23")).toBe(1994);
    expect(yearOf("")).toBeNull();
    expect(yearOf(undefined)).toBeNull();
  });
});

describe("inCinemaWindow", () => {
  const cinema = (date: string) => [{ kind: "cinema" as const, date }];

  it("is open from 8 weeks after the cinema release to 2 weeks before it", () => {
    expect(inCinemaWindow(cinema("2026-12-04"), "2026-12-12")).toBe(true);
    expect(inCinemaWindow(cinema("2026-12-20"), "2026-12-12")).toBe(true);
    expect(inCinemaWindow(cinema("2026-10-01"), "2026-12-12")).toBe(false);
    expect(inCinemaWindow(cinema("2027-01-15"), "2026-12-12")).toBe(false);
  });

  it("needs a cinema release", () => {
    expect(inCinemaWindow([{ kind: "digital", date: "2026-12-04" }], "2026-12-12")).toBe(false);
    expect(inCinemaWindow([], "2026-12-12")).toBe(false);
  });
});

describe("showtimeLinks", () => {
  it("searches the title's showtimes", () => {
    const google = showtimeLinks("La stella del mattino").at(-1)!;
    expect(new URL(google.href).searchParams.get("q")).toBe("La stella del mattino orari cinema");
  });
});
