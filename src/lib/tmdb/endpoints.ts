// Where the TMDB API lives. Tests point TMDB_API_URL at a fake TMDB; on Vercel only the real one is allowed.

export type Env = Record<string, string | undefined>;

export const realTmdbApiUrl = "https://api.themoviedb.org";

export function tmdbApiUrl(env: Env = process.env): string {
  return env.TMDB_API_URL?.trim() || realTmdbApiUrl;
}

/** Stops `next build` and `next start` on Vercel when TMDB_API_URL points anywhere but TMDB. */
export function assertRealTmdbOnVercel(env: Env = process.env): void {
  if (env.VERCEL && tmdbApiUrl(env) !== realTmdbApiUrl) {
    throw new Error("TMDB_API_URL su Vercel deve essere vuota o https://api.themoviedb.org.");
  }
}
