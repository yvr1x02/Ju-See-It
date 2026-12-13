// "Statistiche" (SPEC, section 8): numbers from the films the user has seen (voted on TMDB). Pure and tested.

/** What the statistics need of one seen film: the vote from the list, the rest from the film's details. */
export type SeenFilm = {
  id: number;
  rating: number | null;
  runtime: number | null;
  releaseDate: string | null;
  genres: { id: number; name: string }[];
  directors: StatPerson[];
  cast: StatPerson[];
};

export type StatPerson = { id: number; name: string };
export type Ranked<T> = T & { count: number };

/** How many actors of each film count: the leading ones, not the whole call sheet. */
export const castPerFilm = 10;

/** The bucket of a vote, as the list's filter reads it: 8 for 8.0 and 8.5; 0.5 goes with 1. */
export function ratingBucket(vote: number): number {
  return Math.min(10, Math.max(1, Math.floor(vote)));
}

/** Most frequent first; equal counts by name, so the order never changes between visits. */
function rank<T extends { id: number; name: string }>(items: T[], limit: number): Ranked<T>[] {
  const counts = new Map<number, Ranked<T>>();
  for (const item of items) {
    const known = counts.get(item.id);
    if (known) known.count++;
    else counts.set(item.id, { ...item, count: 1 });
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, limit);
}

export type Stats = {
  seen: number;
  minutes: number;
  /** Films without a runtime on TMDB: left out of the hours. */
  withoutRuntime: number;
  averageRating: number | null;
  /** Ten buckets, 1 to 10, with zeros. */
  ratings: { bucket: number; count: number }[];
  genres: Ranked<{ id: number; name: string }>[];
  directors: Ranked<StatPerson>[];
  actors: Ranked<StatPerson>[];
  /** Oldest first, only the decades with films. */
  decades: { decade: number; count: number }[];
};

export function computeStats(films: SeenFilm[]): Stats {
  const runtimes = films.map((film) => film.runtime).filter((runtime): runtime is number => typeof runtime === "number" && runtime > 0);
  const votes = films.map((film) => film.rating).filter((rating): rating is number => typeof rating === "number");
  const ratings = Array.from({ length: 10 }, (_, index) => ({ bucket: index + 1, count: 0 }));
  for (const vote of votes) ratings[ratingBucket(vote) - 1].count++;

  const decades = new Map<number, number>();
  for (const film of films) {
    const year = Number(film.releaseDate?.slice(0, 4));
    if (!Number.isInteger(year) || year < 1870) continue;
    const decade = Math.floor(year / 10) * 10;
    decades.set(decade, (decades.get(decade) ?? 0) + 1);
  }

  return {
    seen: films.length,
    minutes: runtimes.reduce((sum, runtime) => sum + runtime, 0),
    withoutRuntime: films.length - runtimes.length,
    averageRating: votes.length ? Math.round((votes.reduce((sum, vote) => sum + vote, 0) / votes.length) * 10) / 10 : null,
    ratings,
    genres: rank(
      films.flatMap((film) => film.genres),
      10,
    ),
    directors: rank(
      films.flatMap((film) => film.directors),
      5,
    ),
    actors: rank(
      films.flatMap((film) => film.cast.slice(0, castPerFilm)),
      5,
    ),
    decades: [...decades.entries()].sort(([a], [b]) => a - b).map(([decade, count]) => ({ decade, count })),
  };
}

/** Hours and minutes of a total, for "42 h 30 min". */
export function hoursAndMinutes(minutes: number): { hours: number; minutes: number } {
  return { hours: Math.floor(minutes / 60), minutes: minutes % 60 };
}

export type PlatformCount = { id: number; name: string; logoPath: string | null; count: number; mine: boolean };

/**
 * The watchlist by platform: for each subscription platform, how many films of the watchlist it has.
 * The user's platforms first when equal, then by name.
 */
export function watchlistByPlatform(
  films: { id: number; subscriptions: { id: number; name: string; logoPath: string | null }[] }[],
  mine: number[],
): PlatformCount[] {
  const owned = new Set(mine);
  const counts = new Map<number, PlatformCount>();
  for (const film of films) {
    for (const platform of new Map(film.subscriptions.map((item) => [item.id, item])).values()) {
      const known = counts.get(platform.id);
      if (known) known.count++;
      else counts.set(platform.id, { ...platform, count: 1, mine: owned.has(platform.id) });
    }
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || Number(b.mine) - Number(a.mine) || a.name.localeCompare(b.name));
}
