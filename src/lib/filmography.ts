// A person's movies as director and as actor (SPEC, section 5).

export type CreditMovie = {
  id: number;
  title: string;
  posterPath: string | null;
  releaseDate: string | null;
  voteAverage: number;
  voteCount: number;
  character?: string;
};

type RawCredit = {
  id?: number;
  title?: string;
  poster_path?: string;
  release_date?: string;
  vote_average?: number;
  vote_count?: number;
  character?: string;
  job?: string;
  adult?: boolean;
};

export type Role = "directing" | "acting";
export type FilmographySort = "year" | "rating";

function toMovie(raw: RawCredit): CreditMovie | null {
  if (typeof raw.id !== "number" || !raw.title || raw.adult) return null;
  return {
    id: raw.id,
    title: raw.title,
    posterPath: raw.poster_path ?? null,
    releaseDate: raw.release_date || null,
    voteAverage: raw.vote_average ?? 0,
    voteCount: raw.vote_count ?? 0,
    ...(raw.character ? { character: raw.character } : {}),
  };
}

function unique(movies: (CreditMovie | null)[]): CreditMovie[] {
  const byId = new Map<number, CreditMovie>();
  for (const movie of movies) if (movie && !byId.has(movie.id)) byId.set(movie.id, movie);
  return [...byId.values()];
}

export function splitCredits(credits: { cast?: RawCredit[]; crew?: RawCredit[] }) {
  return {
    directing: unique((credits.crew ?? []).filter((credit) => credit.job === "Director").map(toMovie)),
    acting: unique((credits.cast ?? []).map(toMovie)),
  };
}

/**
 * By year: the most recent first, unreleased movies (no date or a future one) at the end.
 * By rating: TMDB's average, counting only movies with at least 20 votes before the rest.
 */
export function sortFilmography(movies: CreditMovie[], sort: FilmographySort, today: string): CreditMovie[] {
  const released = (movie: CreditMovie) => movie.releaseDate !== null && movie.releaseDate <= today;
  return [...movies].sort((a, b) => {
    if (sort === "rating") {
      const reliable = Number(b.voteCount >= 20) - Number(a.voteCount >= 20);
      return reliable || b.voteAverage - a.voteAverage || a.title.localeCompare(b.title);
    }
    const order = Number(released(b)) - Number(released(a));
    if (order) return order;
    return (b.releaseDate ?? "").localeCompare(a.releaseDate ?? "") || a.title.localeCompare(b.title);
  });
}

export function isUpcoming(movie: CreditMovie, today: string): boolean {
  return movie.releaseDate === null || movie.releaseDate > today;
}

/**
 * TMDB's "character" for people who play themselves (documentaries, shows): "Self", "Himself",
 * "Herself - Host", "Self (archive footage)". The page says it in the interface's language instead.
 */
export function isSelf(character: string | null | undefined): boolean {
  return /^(self|himself|herself|themselves|themself)\b/i.test(character?.trim() ?? "");
}

/** TMDB's gender code (1 female, 2 male, 3 non-binary, 0 not set), for wording such as "sé stessa". */
export type Gender = "female" | "male" | "other";
export function genderOf(code: number | null | undefined): Gender {
  return code === 1 ? "female" : code === 2 ? "male" : "other";
}
