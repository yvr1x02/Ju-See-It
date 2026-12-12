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

  it("takes the first three that remain", () => {
    const keywords = [kw(1, "sequel"), kw(2, "time loop"), kw(3, "paris, france"), kw(4, "heist"), kw(5, "amnesia"), kw(6, "twins")];
    expect(premiseKeywords(keywords).map((keyword) => keyword.id)).toEqual([2, 4, 5]);
  });
});

describe("rankPremiseMatches", () => {
  const loop = kw(10, "time loop");
  const movie = (id: number, genreIds: number[], voteCount: number) => ({ id, genreIds, voteCount });

  it("puts films of another genre first, then the best known, without the film itself or duplicates", () => {
    const ranked = rankPremiseMatches(1, [35], [
      { movie: movie(1, [35], 9000), keyword: loop },
      { movie: movie(2, [35], 5000), keyword: loop },
      { movie: movie(3, [27], 800), keyword: loop },
      { movie: movie(4, [878], 3000), keyword: loop },
      { movie: movie(3, [27], 800), keyword: kw(11, "groundhog day") },
    ]);
    expect(ranked.map((candidate) => candidate.movie.id)).toEqual([4, 3, 2]);
    expect(ranked[1].keyword).toEqual(loop);
  });

  it("stops at the limit", () => {
    const found = Array.from({ length: 20 }, (_, index) => ({ movie: movie(index + 2, [1], index), keyword: loop }));
    expect(rankPremiseMatches(1, [], found)).toHaveLength(12);
  });
});
