// Where the TMDB API lives. Tests point TMDB_API_URL at a fake TMDB; on Vercel only the real one is allowed.

export type Env = Record<string, string | undefined>;

export const realTmdbApiUrl = "https://api.themoviedb.org";

export function tmdbApiUrl(env: Env = process.env): string {
  return env.TMDB_API_URL?.trim() || realTmdbApiUrl;
}

export const realTmdbAuthUrl = "https://www.themoviedb.org/authenticate";

/** The TMDB page where the user approves the request token (login, ADR-0002). Tests point it at the fake TMDB. */
export function tmdbAuthUrl(env: Env = process.env): string {
  return env.TMDB_AUTH_URL?.trim() || realTmdbAuthUrl;
}

/** Stops `next build` and `next start` on Vercel when TMDB_API_URL points anywhere but TMDB. */
export function assertRealTmdbOnVercel(env: Env = process.env): void {
  if (env.VERCEL && tmdbApiUrl(env) !== realTmdbApiUrl) {
    throw new Error("TMDB_API_URL su Vercel deve essere vuota o https://api.themoviedb.org.");
  }
  if (env.VERCEL && tmdbAuthUrl(env) !== realTmdbAuthUrl) {
    throw new Error("TMDB_AUTH_URL su Vercel deve essere vuota o https://www.themoviedb.org/authenticate.");
  }
}
