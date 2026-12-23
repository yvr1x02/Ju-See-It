import "server-only";
import { cinemaReleaseNow, pickFeatured, recentRange } from "@/lib/home";
import { tmdbLanguage, type Locale } from "@/lib/locales";
import { cacheFor, tmdbClient, unwrap } from "./client";
import { compact, toMovieSummary, type MovieSummary } from "./types";

// The Home's lists, the same for everyone in a country: shared cache of 6 hours (ADR-0003).

type RawMovie = Parameters<typeof toMovieSummary>[0] & { popularity?: number; backdrop_path?: string | null; overview?: string; genre_ids?: number[] };

export type FeaturedMovie = MovieSummary & { backdropPath: string | null; overview: string };

export type CinemaMovie = MovieSummary & { inCinemasSince: string; backdropPath: string | null };

/** The film's release dates, shared with the movie page's own request (same URL, same cache). */
export async function releaseDates(id: number) {
  const data = unwrap(
    await tmdbClient(cacheFor.sixHours).GET("/3/movie/{movie_id}/release_dates", { params: { path: { movie_id: id } } }),
    "le date di uscita",
  );
  return data.results;
}

/**
 * In cinemas in the country: TMDB's "now playing", each film checked against its own release dates in
 * the country (cinema, in the last weeks), so a film released only elsewhere or long ago is left out.
 * 1 + 20 requests, shared cache 6 hours (ADR-0003).
 */
export async function getNowPlaying(
  region: string,
  locale: Locale,
  today = new Date(),
): Promise<{ movies: CinemaMovie[]; featured: (FeaturedMovie & { inCinemasSince: string }) | null }> {
  const data = unwrap(
    await tmdbClient(cacheFor.sixHours).GET("/3/movie/now_playing", {
      params: { query: { language: tmdbLanguage[locale], region, page: 1 } },
    }),
    "i film al cinema",
  );
  const raw = ((data.results ?? []) as RawMovie[]).filter((movie) => !movie.adult && typeof movie.id === "number");
  const since = await Promise.all(raw.map((movie) => releaseDates(movie.id!).then((dates) => cinemaReleaseNow(dates, region, today)).catch(() => null)));
  const confirmed = raw.flatMap((movie, index) => {
    const summary = toMovieSummary(movie);
    return summary && since[index] ? [{ raw: movie, movie: { ...summary, inCinemasSince: since[index]!, backdropPath: movie.backdrop_path ?? null } }] : [];
  });
  const best = pickFeatured(confirmed.map(({ raw: movie }) => movie));
  const featured = confirmed.find(({ raw: movie }) => movie === best);
  return {
    movies: confirmed.map(({ movie }) => movie),
    featured: featured
      ? { ...featured.movie, overview: featured.raw.overview?.trim() ?? "" }
      : null,
  };
}

async function rawTrending(locale: Locale): Promise<RawMovie[]> {
  const data = unwrap(
    await tmdbClient(cacheFor.sixHours).GET("/3/trending/movie/{time_window}", {
      params: { path: { time_window: "week" }, query: { language: tmdbLanguage[locale] } },
    }),
    "i film di tendenza",
  );
  return (data.results ?? []) as RawMovie[];
}

export async function getTrending(locale: Locale): Promise<MovieSummary[]> {
  return compact((await rawTrending(locale)).map(toMovieSummary));
}

/** A still for each genre, from the week's trending films (the same cached request), each film used once. */
export async function getGenreStills(locale: Locale): Promise<Map<number, string>> {
  const stills = new Map<number, string>();
  for (const movie of await rawTrending(locale)) {
    if (!movie.backdrop_path || movie.adult) continue;
    const genre = (movie.genre_ids ?? []).find((id) => !stills.has(id));
    if (genre !== undefined) stills.set(genre, movie.backdrop_path);
  }
  return stills;
}

/** How far back "Nuovi in streaming" looks. */
export const streamingDays = 45;

/**
 * New on streaming in the country: digital releases (type 4) of the last weeks that are on a
 * subscription or free platform there. TMDB has no "added to Netflix on" date, so the release date is
 * the best signal; when the country has too few digital dates, recent films on a platform fill in.
 */
export async function getNewOnStreaming(region: string, locale: Locale, today = new Date()): Promise<MovieSummary[]> {
  const client = tmdbClient(cacheFor.sixHours);
  const common = {
    include_adult: false,
    language: tmdbLanguage[locale],
    sort_by: "popularity.desc" as const,
    watch_region: region,
    with_watch_monetization_types: "flatrate|free|ads",
  };
  const recent = recentRange(today, streamingDays);
  const digital = unwrap(
    await client.GET("/3/discover/movie", {
      params: {
        query: {
          ...common,
          region,
          "release_date.gte": recent.from,
          "release_date.lte": recent.to,
          // The schema types it as one number; TMDB takes the type as given.
          with_release_type: 4,
        },
      },
    }),
    "le novità in streaming",
  );
  const movies = compact(((digital.results ?? []) as RawMovie[]).map(toMovieSummary));
  if (movies.length >= 6) return movies;

  const older = recentRange(today, 120);
  const filler = unwrap(
    await client.GET("/3/discover/movie", {
      params: { query: { ...common, "primary_release_date.gte": older.from, "primary_release_date.lte": older.to } },
    }),
    "le novità in streaming",
  );
  const seen = new Set(movies.map((movie) => movie.id));
  return [...movies, ...compact(((filler.results ?? []) as RawMovie[]).map(toMovieSummary)).filter((movie) => !seen.has(movie.id))];
}
