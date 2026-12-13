import "server-only";
import { tmdbLanguage, type Locale } from "@/lib/locales";
import { releasesIn, weekDays, type DayRelease } from "@/lib/releases";
import { cacheFor, tmdbClient, unwrap } from "./client";
import { releaseDates } from "./discovery";
import { compact, toMovieSummary, type MovieSummary } from "./types";

/** How many films of a week are checked: two pages of TMDB, the best known first. */
const pages = [1, 2];

/**
 * The week's releases in the country (SPEC, section 7): TMDB's discover finds the films with a cinema or
 * digital release there that week; each film's own dates then say which day and which kind.
 * 2 + up to 40 requests per week, all in the shared cache for 6 hours (ADR-0003); the dates are the
 * same requests as the movie page's.
 */
export async function getWeekReleases(monday: string, region: string, locale: Locale): Promise<DayRelease<MovieSummary>[]> {
  const days = weekDays(monday);
  const from = days[0];
  const to = days[6];
  const results = await Promise.all(
    pages.map(async (page) =>
      unwrap(
        await tmdbClient(cacheFor.sixHours).GET("/3/discover/movie", {
          params: {
            query: {
              include_adult: false,
              language: tmdbLanguage[locale],
              region,
              sort_by: "popularity.desc",
              "release_date.gte": from,
              "release_date.lte": to,
              // The schema types it as one number, but TMDB documents "|" for OR between types.
              with_release_type: "2|3|4" as unknown as number,
              page,
            },
          },
        }),
        "le uscite",
      ),
    ),
  );
  const seen = new Set<number>();
  const movies = compact(results.flatMap((result) => result.results ?? []).map(toMovieSummary)).filter((movie) => !seen.has(movie.id) && seen.add(movie.id));
  const dated = await Promise.all(
    movies.map(async (movie) => {
      const dates = await releaseDates(movie.id).catch(() => undefined);
      return releasesIn(dates, region, from, to).map((release) => ({ movie, ...release }));
    }),
  );
  return dated.flat();
}
