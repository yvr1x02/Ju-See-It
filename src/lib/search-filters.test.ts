import { describe, expect, it } from "vitest";
import { decadeRange, hasDiscoverFilters, parseSearchFilters } from "./search-filters";

describe("parseSearchFilters", () => {
  it("reads every filter from the address", () => {
    expect(
      parseSearchFilters({ q: " totoro ", director: "Sorrentino", actor: "Servillo", genre: "18", decade: "2010", platform: ["8", "119", "8"] }),
    ).toEqual({ q: "totoro", director: "Sorrentino", actor: "Servillo", genre: 18, decade: 2010, platforms: [8, 119] });
  });

  it("ignores invalid values", () => {
    expect(parseSearchFilters({ genre: "x", decade: "2013", platform: "-1" })).toEqual({
      q: "",
      director: "",
      actor: "",
      genre: null,
      decade: null,
      platforms: [],
    });
  });
});

describe("hasDiscoverFilters", () => {
  it("is false for a plain title search", () => {
    expect(hasDiscoverFilters(parseSearchFilters({ q: "totoro" }))).toBe(false);
    expect(hasDiscoverFilters(parseSearchFilters({ q: "x", platform: "8" }))).toBe(true);
  });
});

describe("decadeRange", () => {
  it("covers the ten years", () => {
    expect(decadeRange(1990)).toEqual({ from: "1990-01-01", to: "1999-12-31" });
  });
});
