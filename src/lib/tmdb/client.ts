import "server-only";
import createClient from "openapi-fetch";
import { tmdbApiUrl, type Env } from "./endpoints";
import type { paths } from "./schema";

/** Cache durations of ADR-0003, in seconds. */
export const cacheFor = {
  sixHours: 6 * 60 * 60,
  sevenDays: 7 * 24 * 60 * 60,
} as const;

export class TmdbNotConfiguredError extends Error {
  constructor() {
    super("TMDB_API_READ_TOKEN non è impostata.");
    this.name = "TmdbNotConfiguredError";
  }
}

export class TmdbNotFoundError extends Error {
  constructor(what: string) {
    super(`TMDB non ha ${what}.`);
    this.name = "TmdbNotFoundError";
  }
}

/** TMDB answered 429 (ADR-0003): `retryAfter` is how many seconds to wait, when TMDB says. */
export class TmdbRateLimitError extends Error {
  constructor(readonly retryAfter: number | null) {
    super("TMDB ha chiesto di rallentare (429).");
    this.name = "TmdbRateLimitError";
  }
}

/** TMDB refused the user's session (expired or revoked on themoviedb.org): the user has to log in again. */
export class TmdbUnauthorizedError extends Error {
  constructor(what: string) {
    super(`TMDB non ha accettato la sessione per ${what}.`);
    this.name = "TmdbUnauthorizedError";
  }
}

export class TmdbError extends Error {
  constructor(readonly status: number, what: string) {
    super(`TMDB ha risposto ${status} per ${what}.`);
    this.name = "TmdbError";
  }
}

/**
 * A typed TMDB client for server code, whose responses share Next.js's fetch cache for `revalidate` seconds
 * (ADR-0003). The token stays on the server: it is read here and sent only to TMDB.
 */
export function tmdbClient(revalidate: number, env: Env = process.env) {
  // openapi-fetch builds a Request, which would drop Next.js's `next` option: pass it to fetch beside it.
  return makeClient((request) => fetch(request, { next: { revalidate } }), env);
}

/**
 * A client for one user's data (their account, list, votes): never in the shared cache (ADR-0003). Its
 * calls carry the session id, which must stay out of logs and of anything sent to the browser.
 */
export function tmdbUserClient(env: Env = process.env) {
  return makeClient((request) => fetch(request, { cache: "no-store" }), env);
}

function makeClient(fetcher: (request: Request) => Promise<Response>, env: Env) {
  const token = env.TMDB_API_READ_TOKEN?.trim();
  if (!token) throw new TmdbNotConfiguredError();
  return createClient<paths>({
    baseUrl: tmdbApiUrl(env),
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
    fetch: fetcher,
  });
}

/** The data of an openapi-fetch result, or the error that explains why there is none. */
export function unwrap<T>(result: { data?: T; response: Response }, what: string): T {
  const { data, response } = result;
  if (data !== undefined && response.ok) return data;
  if (response.status === 404) throw new TmdbNotFoundError(what);
  if (response.status === 401) throw new TmdbUnauthorizedError(what);
  if (response.status === 429) {
    const seconds = Number(response.headers.get("Retry-After"));
    throw new TmdbRateLimitError(Number.isFinite(seconds) && seconds > 0 ? seconds : null);
  }
  throw new TmdbError(response.status, what);
}
