import "server-only";
import { tmdbLanguage, type Locale } from "@/lib/locales";
import { hasMainGenre, maxMinutes, randomPage, type Candidate, type TonightQuery } from "@/lib/tonight";
import type { RawCountryProviders } from "@/lib/watch-providers";
import { cacheFor, tmdbClient, unwrap } from "./client";
import { getThemeKeywordIds } from "./discover";
import { compact, toMovieSummary, type MovieSummary } from "./types";

// "Cosa guardo stasera?" needs runtime, genres and platforms of each watchlist film: the lists don't carry
// them (ADR-0002), so each film costs two requests, both in the shared cache (7 days, 6 hours: ADR-0003).

/** How many watchlist films are considered: 2 pages of TMDB, 80 requests the first time at most. */
export const tonightCandidateLimit = 40;

export type TonightCandidate = Candidate & { movie: MovieSummary };

// The keywords come in the same request (`append_to_response`), for "Psicologico": no extra cost.
async function basics(id: number, locale: Locale): Promise<{ runtime: number | null; genreIds: number[]; keywords: string[] }> {
  const data = unwrap(
    await tmdbClient(cacheFor.sevenDays).GET("/3/movie/{movie_id}", {
      params: { path: { movie_id: id }, query: { language: tmdbLanguage[locale], append_to_response: "keywords" } },
    }),
    "il film",
  ) as { runtime?: number; genres?: { id?: number }[]; keywords?: { keywords?: { name?: string }[] } };
  return {
    runtime: data.runtime || null,
    genreIds: (data.genres ?? []).flatMap((genre) => (typeof genre.id === "number" ? [genre.id] : [])),
    keywords: (data.keywords?.keywords ?? []).flatMap((keyword) => (keyword.name ? [keyword.name.toLowerCase()] : [])),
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
  // TMDB can't ask "these genres OR these keywords" at once: with both, one search each, joined.
  const keywords = query.theme ? await getThemeKeywordIds(query.theme) : [];
  const searches: Pick<Filter, "genres" | "keywords">[] = [];
  if (query.genres.length || !query.theme) searches.push({ genres: query.genres, keywords: [] });
  if (query.theme && keywords.length) searches.push({ genres: [], keywords });
  const page = randomPage(seed);
  const results = await Promise.all(
    searches.map(async (search) => {
      const filter = { ...search, query, platforms, region, locale };
      const movies = await randomPoolPage(filter, page);
      return movies.length || page === 1 ? movies : randomPoolPage(filter, 1);
    }),
  );
  const seen = new Set<number>();
  return results.flat().filter((movie) => !seen.has(movie.id) && seen.add(movie.id));
}

type Filter = { query: TonightQuery; genres: number[]; keywords: number[]; platforms: number[]; region: string; locale: Locale };

async function randomPoolPage({ query, genres, keywords, platforms, region, locale }: Filter, page: number): Promise<MovieSummary[]> {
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
          ...(genres.length ? { with_genres: genres.join("|") } : {}),
          ...(keywords.length ? { with_keywords: keywords.join("|") } : {}),
          ...(max ? { "with_runtime.lte": max, "with_runtime.gte": 60 } : {}),
          ...(query.mine && platforms.length
            ? { with_watch_providers: platforms.join("|"), watch_region: region, with_watch_monetization_types: "flatrate" }
            : {}),
        },
      },
    }),
    "i film a caso",
  );
  // TMDB matches any of a film's genres: keep only the films whose main genre was chosen.
  const results = (data.results ?? []).filter((movie) => !genres.length || hasMainGenre(movie.genre_ids ?? [], genres));
  return compact(results.map(toMovieSummary));
}
