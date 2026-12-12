// "Stessa premessa" (SPEC, section 10): films linked by the same narrative device, premise or trope, even
// across genres. TMDB's keywords often name the premise ("time loop", "heist", "body swap"); many others
// name a place, a source or a production fact, and say nothing about the story. Pure and tested.

/** Keywords that say nothing about the premise. Lowercase, as TMDB writes them. */
const genericKeywords = new Set([
  "based on novel or book",
  "based on comic",
  "based on manga",
  "based on true story",
  "based on play or musical",
  "based on video game",
  "based on young adult novel",
  "based on short story",
  "based on tv series",
  "based on memoir or autobiography",
  "biography",
  "sequel",
  "prequel",
  "remake",
  "reboot",
  "spin off",
  "duringcreditsstinger",
  "aftercreditsstinger",
  "woman director",
  "independent film",
  "live action",
  "live action remake",
  "anime",
  "3d",
  "imax",
  "black and white",
  "silent film",
  "short film",
  "musical",
  "historical",
  "period drama",
  "friendship",
  "love",
  "family",
  "romance",
  "murder",
  "death",
  "violence",
  "lgbt",
  "gay theme",
  "lesbian",
  "superhero",
  "dc extended universe (dceu)",
  "marvel cinematic universe (mcu)",
  "shared universe",
  "female protagonist",
  "male protagonist",
  "post-credits scene",
  "cult film",
  "satire",
  "parody",
  "drama",
  "comedy",
  "dark comedy",
  "thriller",
  "horror",
  "suspenseful",
  "intense",
  "admiring",
  "amused",
  "dramatic",
  "inspirational",
  "hopeful",
  "sentimental",
]);

export type Keyword = { id: number; name: string };

/** Generic keywords, decades ("1980s"), years and places ("rome, italy") are dropped. */
export function isPremiseKeyword(keyword: Keyword): boolean {
  const name = keyword.name.trim().toLowerCase();
  if (!name || genericKeywords.has(name)) return false;
  if (/^\d{2,4}s?$/.test(name) || /^\d{4}s?\b/.test(name)) return false;
  // "city, country" and "state, usa": places, not premises.
  if (/^[^,]+, [^,]+$/.test(name)) return false;
  return true;
}

/** The first `max` premise keywords, in TMDB's order. */
export function premiseKeywords(keywords: Keyword[], max = 3): Keyword[] {
  return keywords.filter(isPremiseKeyword).slice(0, max);
}

export type PremiseCandidate<M> = { movie: M & { id: number; genreIds: number[]; voteCount: number }; keyword: Keyword };

/**
 * One list from the films found for each keyword: no duplicates, not the film itself, films of
 * another genre first (the point of the feature), then the best known. Each keeps the keyword that linked it.
 */
export function rankPremiseMatches<M>(
  sourceId: number,
  sourceGenres: number[],
  found: PremiseCandidate<M>[],
  limit = 12,
): PremiseCandidate<M>[] {
  const seen = new Set<number>([sourceId]);
  const unique = found.filter(({ movie }) => {
    if (seen.has(movie.id)) return false;
    seen.add(movie.id);
    return true;
  });
  const otherGenre = (candidate: PremiseCandidate<M>) => (candidate.movie.genreIds.some((genre) => sourceGenres.includes(genre)) ? 1 : 0);
  return unique
    .map((candidate, index) => ({ candidate, index }))
    .sort((a, b) => otherGenre(a.candidate) - otherGenre(b.candidate) || b.candidate.movie.voteCount - a.candidate.movie.voteCount || a.index - b.index)
    .slice(0, limit)
    .map(({ candidate }) => candidate);
}
