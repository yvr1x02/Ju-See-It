import { describe, expect, it } from "vitest";
import { isUpcoming, sortFilmography, splitCredits, genderOf, isSelf } from "./filmography";

const credits = {
  cast: [
    { id: 1, title: "Primo", release_date: "2010-01-01", vote_average: 7, vote_count: 100, character: "Lui" },
    { id: 1, title: "Primo", release_date: "2010-01-01", vote_average: 7, vote_count: 100, character: "Doppio" },
    { id: 9, title: "Vietato", adult: true },
  ],
  crew: [
    { id: 2, title: "Diretto", job: "Director", release_date: "2015-05-05", vote_average: 8, vote_count: 10 },
    { id: 3, title: "Scritto", job: "Screenplay" },
    { id: 4, title: "Futuro", job: "Director", release_date: "2099-01-01" },
    { id: 5, title: "Senza data", job: "Director", release_date: "" },
  ],
};

describe("splitCredits", () => {
  it("keeps only Director jobs, dedupes and drops adult movies", () => {
    const { directing, acting } = splitCredits(credits);
    expect(directing.map((movie) => movie.id)).toEqual([2, 4, 5]);
    expect(acting.map((movie) => [movie.id, movie.character])).toEqual([[1, "Lui"]]);
  });
});

describe("sortFilmography", () => {
  const { directing } = splitCredits(credits);
  const today = "2026-12-11";

  it("by year puts the most recent first and unreleased movies last", () => {
    const more = [...directing, { id: 6, title: "Vecchio", posterPath: null, releaseDate: "2001-01-01", voteAverage: 9, voteCount: 50 }];
    expect(sortFilmography(more, "year", today).map((movie) => movie.id)).toEqual([2, 6, 4, 5]);
  });

  it("by rating trusts movies with enough votes first", () => {
    const more = [...directing, { id: 6, title: "Vecchio", posterPath: null, releaseDate: "2001-01-01", voteAverage: 6, voteCount: 50 }];
    expect(sortFilmography(more, "rating", today)[0].id).toBe(6);
  });

  it("knows which movies are not out yet", () => {
    expect(directing.filter((movie) => isUpcoming(movie, today)).map((movie) => movie.id)).toEqual([4, 5]);
  });
});

describe("isSelf", () => {
  it("recognises people playing themselves", () => {
    for (const character of ["Self", "Himself", "herself", "Self - Host", "Himself (archive footage)", "Themselves"]) {
      expect(isSelf(character)).toBe(true);
    }
  });

  it("leaves real characters alone", () => {
    for (const character of ["Selma", "Luca", "", undefined, "The Self-Made Man"]) {
      expect(isSelf(character)).toBe(false);
    }
  });
});

describe("genderOf", () => {
  it("reads TMDB's codes, and anything else as other", () => {
    expect([1, 2, 3, 0, undefined].map(genderOf)).toEqual(["female", "male", "other", "other", "other"]);
  });
});
