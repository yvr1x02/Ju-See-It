import "server-only";
import { tmdbLanguage, type Locale } from "@/lib/locales";
import type { Session } from "@/lib/session";
import { computeStats, watchlistByPlatform, type PlatformCount, type SeenFilm, type Stats } from "@/lib/stats";
import { getAllRated, getListPage, ratedPageLimit } from "./account";
import { cacheFor, tmdbClient, TmdbNotFoundError, unwrap } from "./client";
import { getSubscriptionProviders } from "./movie";
import { compact } from "./types";

/** How many requests to TMDB run at once: well under its limit of about 50 a second (ADR-0003). */
const parallel = 10;

async function mapLimit<T, R>(items: T[], run: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await run(items[index]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(parallel, items.length) }, worker));
  return results;
}

type RawPerson = { id?: number; name?: string; job?: string };

/**
 * One seen film's details with its credits, in one request (`append_to_response`): the same for every user,
 * so in the shared cache for 7 days. A film TMDB no longer has is left out.
 */
async function getSeenFilm(id: number, rating: number | null, locale: Locale): Promise<SeenFilm | null> {
  try {
    const movie = unwrap(
      await tmdbClient(cacheFor.sevenDays).GET("/3/movie/{movie_id}", {
        params: { path: { movie_id: id }, query: { language: tmdbLanguage[locale], append_to_response: "credits" } },
      }),
      "il film",
    );
    const credits = (movie as { credits?: { cast?: RawPerson[]; crew?: RawPerson[] } }).credits ?? {};
    const person = (raw: RawPerson) => (typeof raw.id === "number" && raw.name ? { id: raw.id, name: raw.name } : null);
    return {
      id,
      rating,
      runtime: movie.runtime || null,
      releaseDate: movie.release_date || null,
      genres: compact((movie.genres ?? []).map((genre) => (typeof genre.id === "number" && genre.name ? { id: genre.id, name: genre.name } : null))),
      directors: compact((credits.crew ?? []).filter((member) => member.job === "Director").map(person)),
      cast: compact((credits.cast ?? []).map(person)),
    };
  } catch (error) {
    if (error instanceof TmdbNotFoundError) return null;
    throw error;
  }
}

export type UserStats = {
  stats: Stats;
  watchlist: number;
  favorites: number;
  byPlatform: PlatformCount[];
  /** More than 500 seen films, or a watchlist past 500: only the first 500 are counted. */
  truncated: boolean;
};

/**
 * Everything the statistics page shows (SPEC, section 8). Requests: the voted list (1 to 25 pages) and the
 * watchlist (1 to 25 pages), the first page of the favourites, then one request per seen film (details and
 * credits, 7 days) and one per watchlist film (platforms, 6 hours), 10 at a time. The film requests are in the
 * shared cache: after the first visit, and for films already opened, they cost nothing.
 */
export async function getUserStats(session: Session, locale: Locale, region: string, platforms: number[]): Promise<UserStats> {
  const [rated, watchlistFirst, favorites] = await Promise.all([
    getAllRated(session, locale),
    getListPage(session, "watchlist", locale, 1),
    getListPage(session, "favorites", locale, 1),
  ]);
  const watchlistLast = Math.min(watchlistFirst.totalPages, ratedPageLimit);
  const watchlistRest = await Promise.all(
    Array.from({ length: watchlistLast - 1 }, (_, index) => getListPage(session, "watchlist", locale, index + 2)),
  );
  const watchlist = [watchlistFirst, ...watchlistRest].flatMap((page) => page.movies);

  const [seen, subscriptions] = await Promise.all([
    mapLimit(rated.movies, (movie) => getSeenFilm(movie.id, movie.rating, locale)),
    mapLimit(watchlist, async (movie) => ({ id: movie.id, subscriptions: await getSubscriptionProviders(movie.id, region) })),
  ]);

  return {
    stats: computeStats(compact(seen)),
    watchlist: watchlistFirst.totalResults,
    favorites: favorites.totalResults,
    byPlatform: watchlistByPlatform(subscriptions, platforms),
    truncated: rated.truncated || watchlistFirst.totalPages > ratedPageLimit,
  };
}
