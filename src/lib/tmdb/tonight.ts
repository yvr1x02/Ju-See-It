import "server-only";
import { tmdbLanguage, type Locale } from "@/lib/locales";
import { maxMinutes, randomPage, type Candidate, type TonightQuery } from "@/lib/tonight";
import type { RawCountryProviders } from "@/lib/watch-providers";
import { cacheFor, tmdbClient, unwrap } from "./client";
import { compact, toMovieSummary, type MovieSummary } from "./types";

// "Cosa guardo stasera?" needs runtime, genres and platforms of each watchlist film: the lists don't carry
// them (ADR-0002), so each film costs two requests, both in the shared cache (7 days, 6 hours: ADR-0003).

/** How many watchlist films are considered: 2 pages of TMDB, 80 requests the first time at most. */
export const tonightCandidateLimit = 40;

export type TonightCandidate = Candidate & { movie: MovieSummary };

async function basics(id: number, locale: Locale): Promise<{ runtime: number | null; genreIds: number[] }> {
  const data = unwrap(
    await tmdbClient(cacheFor.sevenDays).GET("/3/movie/{movie_id}", { params: { path: { movie_id: id }, query: { language: tmdbLanguage[locale] } } }),
    "il film",
  );
  return {
    runtime: data.runtime || null,
    genreIds: (data.genres ?? []).flatMap((genre) => (typeof genre.id === "number" ? [genre.id] : [])),
  };
}

async function offers(id: number, region: string): Promise<Pick<Candidate, "subscription" | "cheap">> {
  const data = unwrap(
    await tmdbClient(cacheFor.sixHours).GET("/3/movie/{movie_id}/watch/providers", { params: { path: { movie_id: id } } }),
    "le piattaforme",
  );
  const country = (data.results as Record<string, RawCountryProviders> | undefined)?.[region];
  const toOffer = (provider: { provider_id?: number; provider_name?: string }) =>
    typeof provider.provider_id === "number" && provider.provider_name ? [{ id: provider.provider_id, name: provider.provider_name }] : [];
  return {
    subscription: (country?.flatrate ?? []).flatMap(toOffer),
    cheap: [
      ...[...(country?.free ?? []), ...(country?.ads ?? [])].flatMap(toOffer).map((offer) => ({ ...offer, kind: "free" as const })),
      ...(country?.rent ?? []).flatMap(toOffer).map((offer) => ({ ...offer, kind: "rent" as const })),
    ],
  };
}

/** The watchlist films with what the suggestions need. A film TMDB can't describe is left out. */
export async function getTonightCandidates(movies: MovieSummary[], region: string, locale: Locale): Promise<TonightCandidate[]> {
  const chosen = movies.slice(0, tonightCandidateLimit);
  const described = await Promise.all(
    chosen.map(async (movie, order) => {
      try {
        const [facts, where] = await Promise.all([basics(movie.id, locale), offers(movie.id, region)]);
        return { id: movie.id, movie, order, ...facts, ...where };
      } catch {
        return null;
      }
    }),
  );
  return compact(described);
}

/**
 * "A caso" beyond the watchlist: well-known films of the chosen genres (any of them) that fit the time,
 * on the user's platforms when asked. Each draw reads one of the first pages (by the seed), so draws
 * don't keep landing on the same 20 films; a page past the end falls back to the first.
 */
export async function getRandomPool(query: TonightQuery, platforms: number[], region: string, locale: Locale, seed: number): Promise<MovieSummary[]> {
  const page = randomPage(seed);
  const movies = await randomPoolPage(query, platforms, region, locale, page);
  return movies.length || page === 1 ? movies : randomPoolPage(query, platforms, region, locale, 1);
}

async function randomPoolPage(query: TonightQuery, platforms: number[], region: string, locale: Locale, page: number): Promise<MovieSummary[]> {
  const max = maxMinutes(query.time);
  const data = unwrap(
    await tmdbClient(cacheFor.sixHours).GET("/3/discover/movie", {
      params: {
        query: {
          include_adult: false,
          language: tmdbLanguage[locale],
          sort_by: "popularity.desc",
          "vote_count.gte": 200,
          page,
          ...(query.genres.length ? { with_genres: query.genres.join("|") } : {}),
          ...(max ? { "with_runtime.lte": max, "with_runtime.gte": 60 } : {}),
          ...(query.mine && platforms.length
            ? { with_watch_providers: platforms.join("|"), watch_region: region, with_watch_monetization_types: "flatrate" }
            : {}),
        },
      },
    }),
    "i film a caso",
  );
  return compact((data.results ?? []).map(toMovieSummary));
}
