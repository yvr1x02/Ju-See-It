import "server-only";
import { weekRange, pickFeatured } from "@/lib/home";
import { tmdbLanguage, type Locale } from "@/lib/locales";
import { cacheFor, tmdbClient, unwrap } from "./client";
import { compact, toMovieSummary, type MovieSummary } from "./types";

// The Home's lists, the same for everyone in a country: shared cache of 6 hours (ADR-0003).

type RawMovie = Parameters<typeof toMovieSummary>[0] & { popularity?: number; backdrop_path?: string | null; overview?: string };

export type FeaturedMovie = MovieSummary & { backdropPath: string | null; overview: string };

export async function getNowPlaying(region: string, locale: Locale): Promise<{ movies: MovieSummary[]; featured: FeaturedMovie | null }> {
  const data = unwrap(
    await tmdbClient(cacheFor.sixHours).GET("/3/movie/now_playing", {
      params: { query: { language: tmdbLanguage[locale], region, page: 1 } },
    }),
    "i film al cinema",
  );
  const raw = ((data.results ?? []) as RawMovie[]).filter((movie) => !movie.adult);
  const best = pickFeatured(raw);
  const summary = best ? toMovieSummary(best) : null;
  return {
    movies: compact(raw.map(toMovieSummary)),
    featured: best && summary ? { ...summary, backdropPath: best.backdrop_path ?? null, overview: best.overview?.trim() ?? "" } : null,
  };
}

export async function getTrending(locale: Locale): Promise<MovieSummary[]> {
  const data = unwrap(
    await tmdbClient(cacheFor.sixHours).GET("/3/trending/movie/{time_window}", {
      params: { path: { time_window: "week" }, query: { language: tmdbLanguage[locale] } },
    }),
    "i film di tendenza",
  );
  return compact(((data.results ?? []) as RawMovie[]).map(toMovieSummary));
}

/**
 * Films coming out in the country in the next 7 days, in cinemas (types 2, 3) or digital (4), most popular
 * first. "Today" is the server's UTC day: at most a few hours off the visitor's.
 */
export async function getReleasesThisWeek(region: string, locale: Locale, today = new Date()): Promise<MovieSummary[]> {
  const { from, to } = weekRange(today);
  const data = unwrap(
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
        },
      },
    }),
    "le uscite della settimana",
  );
  return compact(((data.results ?? []) as RawMovie[]).map(toMovieSummary));
}
