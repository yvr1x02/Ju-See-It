import { describe, expect, it } from "vitest";
import { pickFeatured, watchlistOnMyPlatforms, weekRange } from "./home";

describe("weekRange", () => {
  it("covers today and the next six days", () => {
    expect(weekRange(new Date("2026-12-11T22:30:00Z"))).toEqual({ from: "2026-12-11", to: "2026-12-17" });
  });

  it("crosses months and years", () => {
    expect(weekRange(new Date("2026-12-29T08:00:00Z"))).toEqual({ from: "2026-12-29", to: "2027-01-04" });
  });
});

describe("pickFeatured", () => {
  it("takes the most popular film with a wide image", () => {
    const movies = [
      { id: 1, popularity: 90, backdrop_path: null },
      { id: 2, popularity: 50, backdrop_path: "/b.jpg" },
      { id: 3, popularity: 70, backdrop_path: "/c.jpg" },
    ];
    expect(pickFeatured(movies)?.id).toBe(3);
  });

  it("falls back to the most popular, and to nothing", () => {
    expect(pickFeatured([{ id: 1, popularity: 1 }, { id: 2, popularity: 5 }])?.id).toBe(2);
    expect(pickFeatured([])).toBeNull();
  });
});

describe("watchlistOnMyPlatforms", () => {
  const netflix = { id: 8, name: "Netflix" };
  const disney = { id: 337, name: "Disney Plus" };
  const prime = { id: 119, name: "Prime Video" };

  it("keeps watchlist order, only films on the user's platforms", () => {
    const result = watchlistOnMyPlatforms(["a", "b", "c"], [[prime], [netflix], [disney, netflix]], [337, 8]);
    expect(result).toEqual([
      { movie: "b", platform: netflix },
      { movie: "c", platform: disney },
    ]);
  });

  it("stops at the limit", () => {
    const movies = Array.from({ length: 10 }, (_, index) => index);
    expect(watchlistOnMyPlatforms(movies, movies.map(() => [netflix]), [8])).toHaveLength(6);
  });

  it("is empty without platforms", () => {
    expect(watchlistOnMyPlatforms(["a"], [[netflix]], [])).toEqual([]);
  });
});
