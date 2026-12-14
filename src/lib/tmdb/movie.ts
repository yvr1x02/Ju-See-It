import "server-only";
import { genderOf, type Gender } from "@/lib/filmography";
import { tmdbLanguage, type Locale } from "@/lib/locales";
import { certificationFor, releasesFor, trailerFor, type Release, type Trailer } from "@/lib/movie-facts";
import { sagaInOrder } from "@/lib/saga";
import type { RawCountryProviders } from "@/lib/watch-providers";
import { cacheFor, tmdbClient, TmdbNotFoundError, unwrap } from "./client";
import { compact, toMovieSummary, type MovieSummary } from "./types";

export type CreditPerson = { id: number; name: string; profilePath: string | null; role?: string; gender: Gender };

export type MovieDetails = {
  id: number;
  title: string;
  originalTitle: string;
  overview: string;
  /** "en" when the interface language had no overview and TMDB's English one is shown (SPEC). */
  overviewLanguage: string | null;
  tagline: string | null;
  posterPath: string | null;
  backdropPath: string | null;
  releaseDate: string | null;
  runtime: number | null;
  genres: { id: number; name: string }[];
  voteAverage: number;
  voteCount: number;
  collection: { id: number; name: string } | null;
  directors: CreditPerson[];
  cast: CreditPerson[];
  certification: string | null;
  releases: Release[];
  trailer: Trailer | null;
  providers: RawCountryProviders | undefined;
  recommendations: MovieSummary[];
};

/**
 * Everything the movie page shows, from six typed answers of TMDB in parallel, each in the shared
 * cache: 7 days for the movie's facts, 6 hours for the platforms (ADR-0003).
 */
export async function getMovie(id: number, locale: Locale, region: string): Promise<MovieDetails> {
  const language = tmdbLanguage[locale];
  const facts = tmdbClient(cacheFor.sevenDays);
  const path = { movie_id: id };
  // Videos in the page's language first, else in English: TMDB filters videos by one language at a time.
  const videosIn = (videoLanguage: string) =>
    facts.GET("/3/movie/{movie_id}/videos", { params: { path, query: { language: videoLanguage } } }).then((r) => unwrap(r, "i video"));
  const [movie, credits, videos, englishVideos, releaseDates, providers, recommendations] = await Promise.all([
    facts.GET("/3/movie/{movie_id}", { params: { path, query: { language } } }).then((r) => unwrap(r, "il film")),
    facts.GET("/3/movie/{movie_id}/credits", { params: { path, query: { language } } }).then((r) => unwrap(r, "il cast")),
    videosIn(language),
    locale === "en" ? null : videosIn("en-US"),
    facts.GET("/3/movie/{movie_id}/release_dates", { params: { path } }).then((r) => unwrap(r, "le uscite")),
    tmdbClient(cacheFor.sixHours)
      .GET("/3/movie/{movie_id}/watch/providers", { params: { path } })
      .then((r) => unwrap(r, "le piattaforme")),
    facts.GET("/3/movie/{movie_id}/recommendations", { params: { path, query: { language } } }).then((r) => unwrap(r, "i consigli")),
  ]);
  if (movie.adult || typeof movie.id !== "number") throw new TmdbNotFoundError("il film");

  let overview = movie.overview?.trim() ?? "";
  let overviewLanguage: string | null = null;
  if (!overview && locale !== "en") {
    const english = await facts.GET("/3/movie/{movie_id}", { params: { path, query: { language: "en-US" } } });
    overview = english.data?.overview?.trim() ?? "";
    if (overview) overviewLanguage = "en";
  }

  const crew = credits.crew ?? [];
  const person = (raw: { id?: number; name?: string; profile_path?: string; gender?: number }, role?: string): CreditPerson | null =>
    typeof raw.id === "number" && raw.name
      ? { id: raw.id, name: raw.name, profilePath: raw.profile_path ?? null, gender: genderOf(raw.gender), ...(role ? { role } : {}) }
      : null;

  return {
    id: movie.id,
    title: movie.title ?? movie.original_title ?? "",
    originalTitle: movie.original_title ?? "",
    overview,
    overviewLanguage,
    tagline: movie.tagline?.trim() || null,
    posterPath: movie.poster_path ?? null,
    backdropPath: movie.backdrop_path ?? null,
    releaseDate: movie.release_date || null,
    runtime: movie.runtime || null,
    genres: compact((movie.genres ?? []).map((genre) => (typeof genre.id === "number" && genre.name ? { id: genre.id, name: genre.name } : null))),
    voteAverage: movie.vote_average ?? 0,
    voteCount: movie.vote_count ?? 0,
    collection: (() => {
      const collection = movie.belongs_to_collection as { id?: number; name?: string } | null | undefined;
      return collection && typeof collection.id === "number" && collection.name ? { id: collection.id, name: collection.name } : null;
    })(),
    directors: compact(crew.filter((member) => member.job === "Director").map((member) => person(member))),
    cast: compact((credits.cast ?? []).slice(0, 8).map((member) => person(member, member.character))),
    certification: certificationFor(releaseDates.results, region),
    releases: releasesFor(releaseDates.results, region),
    trailer: trailerFor(videos.results) ?? trailerFor(englishVideos?.results),
    providers: (providers.results as Record<string, RawCountryProviders> | undefined)?.[region],
    recommendations: compact(((recommendations as { results?: Parameters<typeof toMovieSummary>[0][] }).results ?? []).map(toMovieSummary)).slice(0, 8),
  };
}

/** TMDB's own page with the real links to the platforms (TMDB gives no deep links: SPEC, section 4). */
export function tmdbWatchPage(id: number, region: string): string {
  return `https://www.themoviedb.org/movie/${id}/watch?locale=${region}`;
}

export type SubscriptionPlatform = { id: number; name: string; logoPath: string | null };

/** Subscription platforms of one movie in the country (6 hours, ADR-0003): person filter, Home watchlist row. */
export async function getSubscriptionProviders(id: number, region: string): Promise<SubscriptionPlatform[]> {
  const data = unwrap(
    await tmdbClient(cacheFor.sixHours).GET("/3/movie/{movie_id}/watch/providers", { params: { path: { movie_id: id } } }),
    "le piattaforme",
  );
  const country = (data.results as Record<string, RawCountryProviders> | undefined)?.[region];
  return (country?.flatrate ?? []).flatMap((provider) =>
    typeof provider.provider_id === "number" && provider.provider_name
      ? [{ id: provider.provider_id, name: provider.provider_name, logoPath: provider.logo_path ?? null }]
      : [],
  );
}

export type Saga = { id: number; name: string; parts: MovieSummary[] };

/** The films of a saga (a TMDB "collection"), in release order. Shared cache, 7 days (ADR-0003). */
export async function getSaga(id: number, locale: Locale): Promise<Saga> {
  const data = unwrap(
    await tmdbClient(cacheFor.sevenDays).GET("/3/collection/{collection_id}", {
      params: { path: { collection_id: id }, query: { language: tmdbLanguage[locale] } },
    }),
    "la saga",
  );
  const parts = compact((data.parts ?? []).map((part) => toMovieSummary(part)));
  return { id, name: data.name ?? "", parts: sagaInOrder(parts) };
}
