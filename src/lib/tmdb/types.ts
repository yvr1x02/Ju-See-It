// The shapes the pages use, made from TMDB's answers by src/lib/tmdb/*.ts.

export type MovieSummary = {
  id: number;
  title: string;
  posterPath: string | null;
  releaseDate: string | null;
  voteAverage: number;
};

export type PersonSummary = {
  id: number;
  name: string;
  profilePath: string | null;
  department: string | null;
};

type RawMovie = {
  id?: number;
  title?: string;
  poster_path?: string | null;
  release_date?: string;
  vote_average?: number;
  adult?: boolean;
};

export function toMovieSummary(raw: RawMovie): MovieSummary | null {
  if (typeof raw.id !== "number" || !raw.title || raw.adult) return null;
  return {
    id: raw.id,
    title: raw.title,
    posterPath: raw.poster_path ?? null,
    releaseDate: raw.release_date || null,
    voteAverage: raw.vote_average ?? 0,
  };
}

type RawPerson = { id?: number; name?: string; profile_path?: string | null; known_for_department?: string; adult?: boolean };

export function toPersonSummary(raw: RawPerson): PersonSummary | null {
  if (typeof raw.id !== "number" || !raw.name || raw.adult) return null;
  return { id: raw.id, name: raw.name, profilePath: raw.profile_path ?? null, department: raw.known_for_department ?? null };
}

export function compact<T>(items: (T | null)[]): T[] {
  return items.filter((item): item is T => item !== null);
}
