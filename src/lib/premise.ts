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

/** The first `max` premise keywords, in TMDB's order (the most relevant come first). */
export function premiseKeywords(keywords: Keyword[], max = 6): Keyword[] {
  return keywords.filter(isPremiseKeyword).slice(0, max);
}

/**
 * How many well-known films (50+ votes) a keyword may have and still say something specific.
 * "new york city" or "revenge" link hundreds of unrelated films; "time loop" a few dozen.
 */
export const broadKeyword = 400;
/** A keyword this rare is enough on its own; a commoner one needs a second keyword in common. */
export const narrowKeyword = 80;

export type PremiseMovie = { id: number; genreIds: number[]; voteCount: number };
/** The films found for one keyword, with TMDB's total count of films that have it. */
export type KeywordGroup<M> = { keyword: Keyword; total: number; movies: (M & PremiseMovie)[] };
export type PremiseMatch<M> = { movie: M & PremiseMovie; keywords: Keyword[] };

/**
 * The films that share the premise, not just a word. Each keyword weighs more the rarer it is; a film
 * must share two keywords, or one rare one. Then: most keywords in common, highest weight, another genre
 * (the point of the feature), the best known. Each film keeps the keywords that link it, rarest first.
 */
export function rankPremiseMatches<M>(sourceId: number, sourceGenres: number[], groups: KeywordGroup<M>[], limit = 12): PremiseMatch<M>[] {
  const useful = groups.filter((group) => group.total > 0 && group.total <= broadKeyword).sort((a, b) => a.total - b.total);
  const byId = new Map<number, { movie: M & PremiseMovie; keywords: Keyword[]; weight: number; rare: boolean }>();
  for (const group of useful) {
    const weight = 1 / Math.log2(2 + group.total);
    for (const movie of group.movies) {
      if (movie.id === sourceId) continue;
      const entry = byId.get(movie.id) ?? { movie, keywords: [], weight: 0, rare: false };
      if (entry.keywords.some((keyword) => keyword.id === group.keyword.id)) continue;
      entry.keywords.push(group.keyword);
      entry.weight += weight;
      entry.rare ||= group.total <= narrowKeyword;
      byId.set(movie.id, entry);
    }
  }
  const otherGenre = (movie: PremiseMovie) => (movie.genreIds.some((genre) => sourceGenres.includes(genre)) ? 1 : 0);
  return [...byId.values()]
    .filter((entry) => entry.keywords.length >= 2 || entry.rare)
    .sort(
      (a, b) =>
        b.keywords.length - a.keywords.length ||
        b.weight - a.weight ||
        otherGenre(a.movie) - otherGenre(b.movie) ||
        b.movie.voteCount - a.movie.voteCount,
    )
    .slice(0, limit)
    .map(({ movie, keywords }) => ({ movie, keywords }));
}
