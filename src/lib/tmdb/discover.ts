import "server-only";
import { tmdbLanguage, type Locale } from "@/lib/locales";
import { decadeRange, themeKeywords, type Theme } from "@/lib/search-filters";
import { cacheFor, tmdbClient, unwrap } from "./client";
import { compact, toMovieSummary, type MovieSummary } from "./types";

export type DiscoverQuery = {
  directorId?: number;
  actorId?: number;
  genre?: number | null;
  /** TMDB keyword ids, any of them. */
  keywords?: number[];
  decade?: number | null;
  platforms?: number[];
  region: string;
  page?: number;
};

/**
 * Movies matching every filter, most popular first. Platforms count only when the movie is in their
 * subscription in the country (SPEC, section 2). `with_crew` matches any crew job: the caller narrows it
 * to the person's directed movies.
 */
export async function discoverMovies(query: DiscoverQuery, locale: Locale): Promise<{ movies: MovieSummary[]; totalPages: number }> {
  const range = query.decade ? decadeRange(query.decade) : null;
  const data = unwrap(
    await tmdbClient(cacheFor.sixHours).GET("/3/discover/movie", {
      params: {
        query: {
          include_adult: false,
          language: tmdbLanguage[locale],
          region: query.region,
          sort_by: "popularity.desc",
          page: query.page ?? 1,
          ...(query.actorId ? { with_cast: String(query.actorId) } : {}),
          ...(query.directorId ? { with_crew: String(query.directorId) } : {}),
          ...(query.genre ? { with_genres: String(query.genre) } : {}),
          ...(query.keywords?.length ? { with_keywords: query.keywords.join("|") } : {}),
          ...(range ? { "primary_release_date.gte": range.from, "primary_release_date.lte": range.to } : {}),
          ...(query.platforms?.length
            ? {
                with_watch_providers: query.platforms.join("|"),
                watch_region: query.region,
                with_watch_monetization_types: "flatrate",
              }
            : {}),
        },
      },
    }),
    "la ricerca con i filtri",
  );
  return { movies: compact((data.results ?? []).map(toMovieSummary)), totalPages: data.total_pages ?? 1 };
}

/** The ids of a theme's keywords (`themeKeywords`), looked up by name once a week (ADR-0003). */
export async function getThemeKeywordIds(theme: Theme): Promise<number[]> {
  const names = themeKeywords[theme];
  const pages = await Promise.all(
    names.map(async (name) =>
      unwrap(await tmdbClient(cacheFor.sevenDays).GET("/3/search/keyword", { params: { query: { query: name } } }), "le parole chiave"),
    ),
  );
  return pages.flatMap((page, index) =>
    (page.results ?? []).flatMap((keyword) => (typeof keyword.id === "number" && keyword.name?.toLowerCase() === names[index] ? [keyword.id] : [])),
  );
}
