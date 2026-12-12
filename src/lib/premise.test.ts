import { describe, expect, it } from "vitest";
import { isPremiseKeyword, premiseKeywords, rankPremiseMatches } from "./premise";

const kw = (id: number, name: string) => ({ id, name });

describe("premise keywords", () => {
  it("keeps the ones that describe the story", () => {
    expect(isPremiseKeyword(kw(1, "time loop"))).toBe(true);
    expect(isPremiseKeyword(kw(2, "heist"))).toBe(true);
    expect(isPremiseKeyword(kw(3, "body swap"))).toBe(true);
  });

  it("drops sources, production facts, decades and places", () => {
    expect(isPremiseKeyword(kw(1, "based on novel or book"))).toBe(false);
    expect(isPremiseKeyword(kw(2, "duringcreditsstinger"))).toBe(false);
    expect(isPremiseKeyword(kw(3, "1980s"))).toBe(false);
    expect(isPremiseKeyword(kw(4, "rome, italy"))).toBe(false);
    expect(isPremiseKeyword(kw(5, "  "))).toBe(false);
  });

  it("takes the first ones that remain", () => {
    const keywords = [kw(1, "sequel"), kw(2, "time loop"), kw(3, "paris, france"), kw(4, "heist"), kw(5, "amnesia"), kw(6, "twins")];
    expect(premiseKeywords(keywords, 3).map((keyword) => keyword.id)).toEqual([2, 4, 5]);
  });
});

describe("rankPremiseMatches", () => {
  const loop = kw(10, "time loop");
  const groundhog = kw(11, "repeating day");
  const city = kw(12, "new york city");
  const revenge = kw(13, "revenge");
  const movie = (id: number, genreIds: number[], voteCount: number) => ({ id, genreIds, voteCount });
  const ids = (matches: { movie: { id: number } }[]) => matches.map((match) => match.movie.id);

  it("ignores keywords shared by hundreds of films", () => {
    const ranked = rankPremiseMatches(1, [35], [{ keyword: city, total: 2500, movies: [movie(2, [18], 9000), movie(3, [27], 8000)] }]);
    expect(ranked).toEqual([]);
  });

  it("a rare keyword is enough on its own; a commoner one needs a second in common", () => {
    const ranked = rankPremiseMatches(1, [35], [
      { keyword: loop, total: 40, movies: [movie(2, [878], 3000)] },
      { keyword: revenge, total: 300, movies: [movie(3, [28], 9000), movie(4, [27], 500)] },
      { keyword: kw(14, "small town"), total: 250, movies: [movie(4, [27], 500)] },
    ]);
    expect(ids(ranked)).toEqual([4, 2]);
    expect(ranked[0].keywords.map((keyword) => keyword.name)).toEqual(["small town", "revenge"]);
  });

  it("puts the films with more keywords in common first, then the rarer link, then another genre", () => {
    const ranked = rankPremiseMatches(1, [35], [
      { keyword: loop, total: 40, movies: [movie(1, [35], 9000), movie(2, [35], 5000), movie(3, [27], 800), movie(4, [878], 3000)] },
      { keyword: groundhog, total: 20, movies: [movie(3, [27], 800), movie(5, [35], 100)] },
    ]);
    expect(ids(ranked)).toEqual([3, 5, 4, 2]);
    expect(ranked[0].keywords).toEqual([groundhog, loop]);
  });

  it("stops at the limit", () => {
    const movies = Array.from({ length: 20 }, (_, index) => movie(index + 2, [1], index));
    expect(rankPremiseMatches(1, [], [{ keyword: loop, total: 20, movies }])).toHaveLength(12);
  });
});
