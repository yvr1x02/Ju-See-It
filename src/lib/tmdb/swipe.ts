import "server-only";
import { tmdbLanguage, type Locale } from "@/lib/locales";
import { trailerFor } from "@/lib/movie-facts";
import type { Session } from "@/lib/session";
import { buildDeck, type SwipeCard } from "@/lib/swipe";
import { getListPage } from "./account";
import { cacheFor, tmdbClient, unwrap } from "./client";
import { getNewOnStreaming, getTrending } from "./discovery";
import { getSubscriptionProviders } from "./movie";
import { compact, toMovieSummary, type MovieSummary } from "./types";

// "Scopri" (swipe): the deck and what each card shows. Every request about a film is the movie page's own
// (same address, same shared cache: ADR-0003), so a film seen here opens at once and the other way round.

/** Films of the user's list whose recommendations open the deck: the last added to "Da vedere", the last loved. */
const seedsFromWatchlist = 3;
const seedsFromRated = 2;
/** Pages of the user's lists read to leave out what they already have (20 films each, not shared). */
const ownPages = 2;

async function recommendations(id: number, locale: Locale): Promise<MovieSummary[]> {
  const data = unwrap(
    await tmdbClient(cacheFor.sevenDays).GET("/3/movie/{movie_id}/recommendations", {
      params: { path: { movie_id: id }, query: { language: tmdbLanguage[locale] } },
    }),
    "i consigli",
  );
  return compact(((data as { results?: Parameters<typeof toMovieSummary>[0][] }).results ?? []).map(toMovieSummary));
}

/**
 * The films to propose, in order. With the login: the recommendations of the user's latest films first,
 * without what is already in "Da vedere" or voted (the last pages of each); then, for everyone, the new
 * films on streaming in Italy and the week's trending ones. A source TMDB can't give is left out.
 */
export async function getSwipeDeck(session: Session | null, region: string, locale: Locale): Promise<MovieSummary[]> {
  const exclude = new Set<number>();
  const sources: MovieSummary[][] = [];
  if (session) {
    const pages = async (tab: "watchlist" | "rated") => {
      const first = await getListPage(session, tab, locale, 1).catch(() => null);
      const rest = Array.from({ length: Math.min(first?.totalPages ?? 1, ownPages) - 1 }, (_, index) => index + 2);
      return [first, ...(await Promise.all(rest.map((page) => getListPage(session, tab, locale, page).catch(() => null))))];
    };
    const [watchlist, rated] = await Promise.all([pages("watchlist"), pages("rated")]);
    const own = (list: typeof watchlist) => list.flatMap((page) => page?.movies ?? []);
    for (const movie of [...own(watchlist), ...own(rated)]) exclude.add(movie.id);
    const seeds = [
      ...own(watchlist).slice(0, seedsFromWatchlist),
      ...own(rated)
        .filter((movie) => (movie.rating ?? 0) >= 7)
        .slice(0, seedsFromRated),
    ];
    sources.push(...(await Promise.all(seeds.map((movie) => recommendations(movie.id, locale).catch(() => [])))));
  }
  const [streaming, trending] = await Promise.all([getNewOnStreaming(region, locale).catch(() => []), getTrending(locale).catch(() => [])]);
  // TMDB's own lists go after the recommendations, as two sources taken in turns with each other.
  return [...buildDeck(sources, exclude), ...buildDeck([streaming, trending], new Set([...exclude, ...sources.flat().map((movie) => movie.id)]))];
}


/**
 * One card: the film's facts, its trailer (in the page's language, else in English) and its subscription
 * platforms in Italy. Three or four requests, the movie page's own. Null when TMDB can't describe it.
 */
async function swipeCard(movie: MovieSummary, region: string, locale: Locale): Promise<SwipeCard | null> {
  const language = tmdbLanguage[locale];
  const facts = tmdbClient(cacheFor.sevenDays);
  const path = { movie_id: movie.id };
  const videosIn = async (videoLanguage: string) =>
    trailerFor(unwrap(await facts.GET("/3/movie/{movie_id}/videos", { params: { path, query: { language: videoLanguage } } }), "i video").results);
  try {
    const [details, trailer, platforms] = await Promise.all([
      facts.GET("/3/movie/{movie_id}", { params: { path, query: { language } } }).then((r) => unwrap(r, "il film")),
      videosIn(language).then((found) => found ?? (locale === "en" ? null : videosIn("en-US"))),
      getSubscriptionProviders(movie.id, region).catch(() => []),
    ]);
    if (details.adult) return null;
    return {
      ...movie,
      backdropPath: details.backdrop_path ?? null,
      overview: details.overview?.trim() ?? "",
      runtime: details.runtime || null,
      genres: (details.genres ?? []).flatMap((genre) => (genre.name ? [genre.name] : [])).slice(0, 3),
      trailer,
      platforms,
    };
  } catch {
    return null;
  }
}

export async function getSwipeCards(movies: MovieSummary[], region: string, locale: Locale): Promise<SwipeCard[]> {
  return compact(await Promise.all(movies.map((movie) => swipeCard(movie, region, locale))));
}
