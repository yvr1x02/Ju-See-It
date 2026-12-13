// The Home's rows (SPEC, section 1). Pure and tested; the pages fetch, these decide.

/** "Questa settimana": from today to 6 days later, as TMDB's YYYY-MM-DD dates. */
export function weekRange(today: Date): { from: string; to: string } {
  const day = (offset: number) => {
    const date = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + offset));
    return date.toISOString().slice(0, 10);
  };
  return { from: day(0), to: day(6) };
}

type Popular = { popularity?: number; backdrop_path?: string | null };

/** The film in the spotlight: the most popular in cinemas that has a wide image to show. */
export function pickFeatured<T extends Popular>(movies: T[]): T | null {
  const withImage = movies.filter((movie) => movie.backdrop_path);
  const pool = withImage.length ? withImage : movies;
  return pool.reduce<T | null>((best, movie) => ((movie.popularity ?? 0) > (best?.popularity ?? -1) ? movie : best), null);
}

export type PlatformMatch<M, P> = { movie: M; platform: P };

/**
 * "Dalla tua watchlist, ora sulle tue piattaforme": the watchlist's films in the subscription of one of the
 * user's platforms, in watchlist order, at most `limit`. The user's first platform wins when there are more.
 */
export function watchlistOnMyPlatforms<M, P extends { id: number }>(
  movies: M[],
  providers: P[][],
  mine: number[],
  limit = 6,
): PlatformMatch<M, P>[] {
  const matches: PlatformMatch<M, P>[] = [];
  movies.forEach((movie, index) => {
    if (matches.length >= limit) return;
    const owned = (providers[index] ?? []).filter((provider) => mine.includes(provider.id));
    owned.sort((a, b) => mine.indexOf(a.id) - mine.indexOf(b.id));
    if (owned.length) matches.push({ movie, platform: owned[0] });
  });
  return matches;
}
