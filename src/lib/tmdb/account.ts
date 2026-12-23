import "server-only";
import { tmdbLanguage, type Locale } from "@/lib/locales";
import type { ListSort, ListTab } from "@/lib/list";
import type { Session } from "@/lib/session";
import { cacheFor, tmdbClient, tmdbUserClient, TmdbError, unwrap } from "./client";
import { compact, toMovieSummary, type MovieSummary } from "./types";

// The user's TMDB account (ADR-0002), with the v3 session: request token, approval on themoviedb.org,
// session id. Every call here is about one user: `tmdbUserClient`, never the shared cache (ADR-0003).

/** Step 1: a request token, valid 60 minutes, that the user approves on TMDB. */
export async function createRequestToken(): Promise<string> {
  const data = unwrap(await tmdbUserClient().GET("/3/authentication/token/new"), "il token di accesso");
  if (!data.request_token) throw new TmdbError(500, "il token di accesso");
  return data.request_token;
}

/** Step 3: the approved token becomes a session. */
export async function createSession(requestToken: string): Promise<string> {
  const data = unwrap(
    await tmdbUserClient().POST("/3/authentication/session/new", { body: { request_token: requestToken } as never }),
    "la sessione",
  );
  if (!data.session_id) throw new TmdbError(500, "la sessione");
  return data.session_id;
}

/** Logout: TMDB forgets the session too, not only the browser. */
export async function deleteSession(sessionId: string): Promise<void> {
  await tmdbUserClient().DELETE("/3/authentication/session", { body: { session_id: sessionId } as never });
}

export type Account = { id: number; name: string; username: string };

export async function getAccount(sessionId: string): Promise<Account> {
  const data = unwrap(
    await tmdbUserClient().GET("/3/account/{account_id}", {
      // TMDB finds the account from the session; the id in the path is not checked.
      params: { path: { account_id: 0 }, query: { session_id: sessionId } },
    }),
    "l'account",
  );
  if (typeof data.id !== "number") throw new TmdbError(500, "l'account");
  return { id: data.id, name: data.name?.trim() ?? "", username: data.username ?? "" };
}

export type ListMovie = MovieSummary & { rating: number | null };
export type ListPage = { movies: ListMovie[]; page: number; totalPages: number; totalResults: number };

type RawListMovie = Parameters<typeof toMovieSummary>[0] & { rating?: number };

function toListPage(data: { page?: number; results?: unknown[]; total_pages?: number; total_results?: number }): ListPage {
  return {
    movies: compact(
      ((data.results ?? []) as RawListMovie[]).map((raw) => {
        const movie = toMovieSummary(raw);
        return movie ? { ...movie, rating: typeof raw.rating === "number" ? raw.rating : null } : null;
      }),
    ),
    page: data.page ?? 1,
    totalPages: Math.max(1, data.total_pages ?? 1),
    totalResults: data.total_results ?? 0,
  };
}

/** One page of a list, the films added last first unless asked otherwise. */
export async function getListPage(session: Session, tab: ListTab, locale: Locale, page = 1, sort: ListSort = "newest"): Promise<ListPage> {
  const client = tmdbUserClient();
  const params = {
    path: { account_id: session.accountId },
    query: { session_id: session.sessionId, language: tmdbLanguage[locale], page, sort_by: sort === "oldest" ? ("created_at.asc" as const) : ("created_at.desc" as const) },
  };
  const what = "la tua lista";
  if (tab === "watchlist") return toListPage(unwrap(await client.GET("/3/account/{account_id}/watchlist/movies", { params }), what));
  if (tab === "favorites") return toListPage(unwrap(await client.GET("/3/account/{account_id}/favorite/movies", { params }), what));
  return toListPage(unwrap(await client.GET("/3/account/{account_id}/rated/movies", { params }), what));
}

/** At most this many pages (20 films each) are read to filter the votes: 500 films. */
export const ratedPageLimit = 25;

/** Every voted film, for the filter by vote; the pages after the first are read in parallel. */
export async function getAllRated(session: Session, locale: Locale): Promise<{ movies: ListMovie[]; truncated: boolean }> {
  const firstPage = await getListPage(session, "rated", locale, 1);
  const last = Math.min(firstPage.totalPages, ratedPageLimit);
  const rest = await Promise.all(Array.from({ length: last - 1 }, (_, index) => getListPage(session, "rated", locale, index + 2)));
  return { movies: [firstPage, ...rest].flatMap((page) => page.movies), truncated: firstPage.totalPages > ratedPageLimit };
}

export type AccountStates = { watchlist: boolean; favorite: boolean; rating: number | null };

export async function getAccountStates(session: Session, movieId: number): Promise<AccountStates> {
  const data = unwrap(
    await tmdbUserClient().GET("/3/movie/{movie_id}/account_states", {
      params: { path: { movie_id: movieId }, query: { session_id: session.sessionId } },
    }),
    "lo stato del film nella tua lista",
  );
  // `rated` is `false` when there is no vote, `{ value }` otherwise.
  const rated = data.rated as { value?: number } | boolean | undefined;
  return {
    watchlist: data.watchlist === true,
    favorite: data.favorite === true,
    rating: typeof rated === "object" && typeof rated.value === "number" ? rated.value : null,
  };
}

const accountWrite = (session: Session) => ({
  params: { path: { account_id: session.accountId }, query: { session_id: session.sessionId } },
});

export async function setWatchlist(session: Session, movieId: number, watchlist: boolean): Promise<void> {
  unwrap(
    await tmdbUserClient().POST("/3/account/{account_id}/watchlist", {
      ...accountWrite(session),
      body: { media_type: "movie", media_id: movieId, watchlist } as never,
    }),
    "la watchlist",
  );
}

export async function setFavorite(session: Session, movieId: number, favorite: boolean): Promise<void> {
  unwrap(
    await tmdbUserClient().POST("/3/account/{account_id}/favorite", {
      ...accountWrite(session),
      body: { media_type: "movie", media_id: movieId, favorite } as never,
    }),
    "i preferiti",
  );
}

export async function rateMovie(session: Session, movieId: number, value: number): Promise<void> {
  unwrap(
    await tmdbUserClient().POST("/3/movie/{movie_id}/rating", {
      params: { path: { movie_id: movieId }, query: { session_id: session.sessionId }, header: { "Content-Type": "application/json;charset=utf-8" } },
      body: { value } as never,
    }),
    "il voto",
  );
}

export async function deleteRating(session: Session, movieId: number): Promise<void> {
  unwrap(
    await tmdbUserClient().DELETE("/3/movie/{movie_id}/rating", {
      params: { path: { movie_id: movieId }, query: { session_id: session.sessionId } },
    }),
    "il voto",
  );
}

export type DemoList = { name: string; movies: ListMovie[] };

/**
 * The demo list (SPEC, "Con e senza login"): a public TMDB list, the same for everyone, so it can use the
 * shared cache. Its id comes from TMDB_DEMO_LIST_ID; without it there is no demo.
 */
export async function getDemoList(locale: Locale, env = process.env): Promise<DemoList | null> {
  const id = Number(env.TMDB_DEMO_LIST_ID);
  if (!Number.isInteger(id) || id <= 0) return null;
  const data = unwrap(
    await tmdbClient(cacheFor.sixHours).GET("/3/list/{list_id}", { params: { path: { list_id: id }, query: { language: tmdbLanguage[locale] } } }),
    "la lista dimostrativa",
  );
  const items = ((data.items ?? []) as (RawListMovie & { media_type?: string })[]).filter((item) => !item.media_type || item.media_type === "movie");
  return { name: data.name ?? "", movies: toListPage({ results: items }).movies };
}
