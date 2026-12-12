import { describe, expect, it } from "vitest";
import { drawPool, eligible, fitsTime, parseTonightQuery, pickRandom, randomPage, randomPages, suggest, type Candidate } from "./tonight";

const netflix = { id: 8, name: "Netflix" };
const disney = { id: 337, name: "Disney Plus" };
const apple = { id: 2, name: "Apple TV", kind: "rent" as const };
const rakuten = { id: 35, name: "Rakuten TV", kind: "free" as const };

function film(id: number, runtime: number | null, extra: Partial<Candidate> = {}): Candidate {
  return { id, runtime, genreIds: [18], keywords: [], subscription: [], cheap: [], order: id, ...extra };
}

describe("parseTonightQuery", () => {
  it("defaults to 2 hours, all genres, and the user's platforms when there are some", () => {
    expect(parseTonightQuery({}, true)).toEqual({ time: "120", genres: [], theme: null, mine: true, round: 0, seed: null, source: "all", skip: null });
    expect(parseTonightQuery({}, false).mine).toBe(false);
  });

  it("reads the choices and drops bad values", () => {
    expect(parseTonightQuery({ time: "long", genre: ["18", "18", "x", "35", "psychological"], mine: "0", round: "2", seed: "42", source: "list", skip: "7" }, true)).toEqual({
      time: "long",
      genres: [18, 35],
      theme: "psychological",
      mine: false,
      round: 2,
      seed: 42,
      source: "list",
      skip: 7,
    });
    expect(parseTonightQuery({ time: "45", round: "-1", seed: "0" }, false)).toEqual({
      time: "120",
      genres: [],
      theme: null,
      mine: false,
      round: 0,
      seed: null,
      source: "all",
      skip: null,
    });
  });
});

describe("fitsTime", () => {
  it("keeps films within the time; a whole evening takes all", () => {
    expect(fitsTime(90, "90")).toBe(true);
    expect(fitsTime(91, "90")).toBe(false);
    expect(fitsTime(null, "150")).toBe(false);
    expect(fitsTime(200, "long")).toBe(true);
    expect(fitsTime(null, "long")).toBe(true);
  });
});

describe("suggest", () => {
  const query = parseTonightQuery({ time: "120" }, false);

  it("gives one film per reason, each different", () => {
    const films = [
      film(0, 100, { subscription: [netflix], cheap: [apple] }),
      film(1, 95, { cheap: [apple, rakuten] }),
      film(2, 110),
      film(3, 180, { subscription: [netflix] }),
    ];
    const result = suggest(films, query, [8]);
    expect(result.map((suggestion) => [suggestion.candidate.id, suggestion.reason.kind])).toEqual([
      [0, "mine"],
      [1, "cheap"],
      [2, "oldest"],
    ]);
    // Free beats rent.
    expect(result[1].reason).toEqual({ kind: "cheap", offer: rakuten });
  });

  it("moves on with the round", () => {
    const films = [film(0, 100, { subscription: [netflix] }), film(1, 100, { subscription: [disney] }), film(2, 100)];
    expect(suggest(films, { ...query, round: 1 }, [8, 337])[0].candidate.id).toBe(1);
  });

  it("matches \"Psicologico\" through the keywords, alone or with genres", () => {
    const films = [film(0, 100, { genreIds: [35] }), film(1, 100, { genreIds: [27], keywords: ["psychological thriller"] }), film(2, 100, { genreIds: [18] })];
    expect(eligible(films, { ...query, theme: "psychological" }, []).map((candidate) => candidate.id)).toEqual([1]);
    expect(eligible(films, { ...query, genres: [35], theme: "psychological" }, []).map((candidate) => candidate.id)).toEqual([0, 1]);
  });

  it("filters by genre and by the user's platforms", () => {
    const films = [film(0, 100, { genreIds: [35], subscription: [netflix] }), film(1, 100, { genreIds: [18] })];
    expect(eligible(films, { ...query, genres: [35] }, []).map((candidate) => candidate.id)).toEqual([0]);
    expect(eligible(films, { ...query, mine: true }, [8]).map((candidate) => candidate.id)).toEqual([0]);
  });
});

describe("pickRandom", () => {
  it("draws the same item for the same seed, and nothing from nothing", () => {
    const items = ["a", "b", "c", "d", "e"];
    expect(pickRandom(items, 42)).toBe(pickRandom(items, 42));
    expect(new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => pickRandom(items, seed))).size).toBeGreaterThan(1);
    expect(pickRandom([], 1)).toBeNull();
  });
});

describe("drawPool", () => {
  const m = (id: number) => ({ id });

  it("joins the list and TMDB without duplicates, marking the list's films", () => {
    expect(drawPool([m(1), m(2)], [m(2), m(3)], null)).toEqual([
      { movie: m(1), inList: true },
      { movie: m(2), inList: true },
      { movie: m(3), inList: false },
    ]);
  });

  it("leaves out the film drawn last, unless it is the only one", () => {
    expect(drawPool([m(1)], [m(3)], 1).map((entry) => entry.movie.id)).toEqual([3]);
    expect(drawPool([m(1)], [], 1).map((entry) => entry.movie.id)).toEqual([1]);
  });
});

describe("randomPage", () => {
  it("spreads draws over the first TMDB pages", () => {
    const pages = new Set(Array.from({ length: 20 }, (_, seed) => randomPage(seed + 1)));
    expect(pages.size).toBe(randomPages);
    expect(Math.min(...pages)).toBe(1);
  });
});
