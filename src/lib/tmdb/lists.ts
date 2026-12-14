import "server-only";
import { tmdbLanguage, type Locale } from "@/lib/locales";
import type { Session } from "@/lib/session";
import { tmdbUserClient, unwrap } from "./client";
import { compact, toMovieSummary, type MovieSummary } from "./types";

// The user's own lists on TMDB ("Halloween", "Da vedere con Julia"), with the v3 session like the rest
// of the account (ADR-0002): created, filled and deleted on TMDB, never copied here.

export type UserList = { id: number; name: string; count: number };
export type UserListDetails = { id: number; name: string; description: string; movies: MovieSummary[] };

/** At most this many lists are read (20 per page). */
const listPageLimit = 5;

const session_ = (session: Session) => ({ session_id: session.sessionId });

export async function getUserLists(session: Session): Promise<UserList[]> {
  const client = tmdbUserClient();
  const lists: UserList[] = [];
  for (let page = 1; page <= listPageLimit; page++) {
    const data = unwrap(
      await client.GET("/3/account/{account_id}/lists", {
        params: { path: { account_id: session.accountId }, query: { ...session_(session), page } },
      }),
      "le tue liste",
    );
    for (const raw of data.results ?? []) {
      if (typeof raw.id === "number" && raw.name) lists.push({ id: raw.id, name: raw.name, count: raw.item_count ?? 0 });
    }
    if (page >= (data.total_pages ?? 1)) break;
  }
  return lists;
}

/** One list with its films (only films: a list made on TMDB can also hold series). */
export async function getUserList(session: Session, id: number, locale: Locale): Promise<UserListDetails> {
  const data = unwrap(
    await tmdbUserClient().GET("/3/list/{list_id}", {
      // The session lets TMDB answer also for a list made private on its site.
      params: { path: { list_id: id }, query: { language: tmdbLanguage[locale], ...session_(session) } as never },
    }),
    "la lista",
  );
  const items = ((data.items ?? []) as (Parameters<typeof toMovieSummary>[0] & { media_type?: string })[]).filter(
    (item) => !item.media_type || item.media_type === "movie",
  );
  return { id, name: data.name ?? "", description: data.description ?? "", movies: compact(items.map(toMovieSummary)) };
}

export async function createUserList(session: Session, name: string, locale: Locale): Promise<number> {
  const data = unwrap(
    await tmdbUserClient().POST("/3/list", {
      params: { query: session_(session) },
      body: { name, description: "", language: tmdbLanguage[locale].slice(0, 2) } as never,
    }),
    "la nuova lista",
  );
  if (typeof data.list_id !== "number") throw new Error("TMDB did not return the new list's id");
  return data.list_id;
}

export async function deleteUserList(session: Session, id: number): Promise<void> {
  // TMDB answers 500 with status_code 11 even when the list is deleted (a known quirk): read it back instead.
  const result = await tmdbUserClient().DELETE("/3/list/{list_id}", { params: { path: { list_id: id }, query: session_(session) } });
  if (result.response.status === 500) {
    const lists = await getUserLists(session);
    if (!lists.some((list) => list.id === id)) return;
  }
  unwrap(result, "la lista");
}

export async function setInUserList(session: Session, id: number, movieId: number, present: boolean): Promise<void> {
  const client = tmdbUserClient();
  const options = { params: { path: { list_id: id }, query: session_(session) }, body: { media_id: movieId } as never };
  unwrap(
    present ? await client.POST("/3/list/{list_id}/add_item", options) : await client.POST("/3/list/{list_id}/remove_item", options),
    "la lista",
  );
}

/** The user's lists, each with whether the film is in it. */
export async function getUserListsWithMovie(session: Session, movieId: number): Promise<(UserList & { hasMovie: boolean })[]> {
  const lists = await getUserLists(session);
  const client = tmdbUserClient();
  return Promise.all(
    lists.map(async (list) => {
      const status = unwrap(
        await client.GET("/3/list/{list_id}/item_status", {
          params: { path: { list_id: list.id }, query: { movie_id: movieId, ...session_(session) } as never },
        }),
        "la lista",
      );
      return { ...list, hasMovie: status.item_present === true };
    }),
  );
}
