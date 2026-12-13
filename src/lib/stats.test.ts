import { describe, expect, it } from "vitest";
import { computeStats, hoursAndMinutes, ratingBucket, watchlistByPlatform, type SeenFilm } from "./stats";

const film = (overrides: Partial<SeenFilm> & { id: number }): SeenFilm => ({
  rating: null,
  runtime: null,
  releaseDate: null,
  genres: [],
  directors: [],
  cast: [],
  ...overrides,
});

describe("ratingBucket", () => {
  it("reads votes as the list's filter does", () => {
    expect(ratingBucket(8)).toBe(8);
    expect(ratingBucket(8.5)).toBe(8);
    expect(ratingBucket(0.5)).toBe(1);
    expect(ratingBucket(10)).toBe(10);
  });
});

describe("computeStats", () => {
  const drama = { id: 3, name: "Dramma" };
  const thriller = { id: 1, name: "Thriller" };
  const anna = { id: 201, name: "Anna" };
  const bruno = { id: 202, name: "Bruno" };
  const films = [
    film({ id: 1, rating: 8, runtime: 120, releaseDate: "1994-10-21", genres: [drama, thriller], directors: [anna], cast: [bruno] }),
    film({ id: 2, rating: 6.5, runtime: 95, releaseDate: "2021-04-09", genres: [drama], directors: [anna], cast: [anna, bruno] }),
    film({ id: 3, rating: 9, runtime: null, releaseDate: "2023-01-01", genres: [thriller] }),
  ];
  const stats = computeStats(films);

  it("counts films, minutes and the average vote", () => {
    expect(stats.seen).toBe(3);
    expect(stats.minutes).toBe(215);
    expect(stats.withoutRuntime).toBe(1);
    expect(stats.averageRating).toBe(7.8);
  });

  it("spreads the votes over ten buckets", () => {
    expect(stats.ratings).toHaveLength(10);
    expect(stats.ratings.find((item) => item.bucket === 6)?.count).toBe(1);
    expect(stats.ratings.find((item) => item.bucket === 1)?.count).toBe(0);
  });

  it("ranks genres, directors and actors, ties by name", () => {
    expect(stats.genres.map((genre) => [genre.name, genre.count])).toEqual([
      ["Dramma", 2],
      ["Thriller", 2],
    ]);
    expect(stats.directors).toEqual([{ ...anna, count: 2 }]);
    expect(stats.actors.map((actor) => [actor.name, actor.count])).toEqual([
      ["Bruno", 2],
      ["Anna", 1],
    ]);
  });

  it("groups the years by decade, oldest first", () => {
    expect(stats.decades).toEqual([
      { decade: 1990, count: 1 },
      { decade: 2020, count: 2 },
    ]);
  });

  it("has no average without votes", () => {
    expect(computeStats([]).averageRating).toBeNull();
    expect(computeStats([]).decades).toEqual([]);
  });
});

describe("hoursAndMinutes", () => {
  it("splits a total", () => {
    expect(hoursAndMinutes(215)).toEqual({ hours: 3, minutes: 35 });
  });
});

describe("watchlistByPlatform", () => {
  const netflix = { id: 8, name: "Netflix", logoPath: null };
  const prime = { id: 119, name: "Prime Video", logoPath: null };
  it("counts each platform once per film, most first, the user's first when equal", () => {
    const counts = watchlistByPlatform(
      [
        { id: 1, subscriptions: [netflix, netflix, prime] },
        { id: 2, subscriptions: [prime] },
        { id: 3, subscriptions: [] },
      ],
      [8],
    );
    expect(counts.map((item) => [item.name, item.count, item.mine])).toEqual([
      ["Prime Video", 2, false],
      ["Netflix", 1, true],
    ]);
  });
});
