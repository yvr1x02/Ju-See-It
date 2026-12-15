import "server-only";
import { tmdbLanguage, type Locale } from "@/lib/locales";
import { cacheFor, tmdbClient, TmdbNotFoundError, unwrap } from "./client";
import { toMovieSummary, type MovieSummary } from "./types";

// The films of a shared list (ADR-0005): the database keeps only their ids, TMDB gives the rest. The same
// request as "Stasera" (with the keywords), so the two share the 7-day cache (ADR-0003).

/** The films in the same order as the ids; a film TMDB no longer has is left out, any other problem fails. */
export async function getMovieSummaries(ids: number[], locale: Locale): Promise<MovieSummary[]> {
  const client = tmdbClient(cacheFor.sevenDays);
  const results = await Promise.allSettled(
    ids.map(async (id) =>
      toMovieSummary(
        unwrap(
          await client.GET("/3/movie/{movie_id}", {
            params: { path: { movie_id: id }, query: { language: tmdbLanguage[locale], append_to_response: "keywords" } },
          }),
          "il film",
        ),
      ),
    ),
  );
  const movies: MovieSummary[] = [];
  for (const result of results) {
    if (result.status === "fulfilled") {
      if (result.value) movies.push(result.value);
    } else if (!(result.reason instanceof TmdbNotFoundError)) {
      throw result.reason;
    }
  }
  return movies;
}
