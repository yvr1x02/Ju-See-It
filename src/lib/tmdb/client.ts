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

/**
 * A typed TMDB client for server code, whose responses share Next.js's fetch cache for `revalidate` seconds
 * (ADR-0003). The token stays on the server: it is read here and sent only to TMDB.
 */
export function tmdbClient(revalidate: number, env: Env = process.env) {
  const token = env.TMDB_API_READ_TOKEN?.trim();
  if (!token) throw new TmdbNotConfiguredError();
  return createClient<paths>({
    baseUrl: tmdbApiUrl(env),
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
    // openapi-fetch builds a Request, which would drop Next.js's `next` option: pass it to fetch beside it.
    fetch: (request) => fetch(request, { next: { revalidate } }),
  });
}
