import { describe, expect, it } from "vitest";
import { inRatingBucket, isRating, parseListQuery, ratingValues } from "./list";

describe("parseListQuery", () => {
  it("defaults to the watchlist, first page", () => {
    expect(parseListQuery({})).toEqual({ tab: "watchlist", rating: null, sort: "newest", page: 1 });
  });

  it("reads tab, rating and page", () => {
    expect(parseListQuery({ tab: "rated", rating: "8", page: "3" })).toEqual({ tab: "rated", rating: 8, sort: "newest", page: 3 });
  });

  it("keeps the rating only on the watched films and only from 1 to 10", () => {
    expect(parseListQuery({ tab: "favorites", rating: "8" }).rating).toBeNull();
    expect(parseListQuery({ tab: "rated", rating: "11" }).rating).toBeNull();
    expect(parseListQuery({ tab: "rated", rating: "7.5" }).rating).toBeNull();
  });

  it("reads the order, newest first unless asked", () => {
    expect(parseListQuery({ sort: "oldest" }).sort).toBe("oldest");
    expect(parseListQuery({ sort: "title" }).sort).toBe("newest");
  });

  it("ignores unknown tabs and bad pages", () => {
    expect(parseListQuery({ tab: "other", page: "-2" })).toEqual({ tab: "watchlist", rating: null, sort: "newest", page: 1 });
    expect(parseListQuery({ page: "abc" }).page).toBe(1);
  });
});

describe("ratings", () => {
  it("are TMDB's 20 steps", () => {
    expect(ratingValues).toHaveLength(20);
    expect(ratingValues[0]).toBe(0.5);
    expect(ratingValues.at(-1)).toBe(10);
    expect(isRating(7.5)).toBe(true);
    expect(isRating(7.3)).toBe(false);
    expect(isRating(0)).toBe(false);
    expect(isRating(10.5)).toBe(false);
  });

  it("a bucket holds the vote and its half", () => {
    expect(inRatingBucket(8, 8)).toBe(true);
    expect(inRatingBucket(8.5, 8)).toBe(true);
    expect(inRatingBucket(9, 8)).toBe(false);
    expect(inRatingBucket(7.5, 8)).toBe(false);
  });
});
