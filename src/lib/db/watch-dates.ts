import type postgres from "postgres";

// The days films were marked seen (ADR-0007), per TMDB account: only ids and the time, nothing else of the
// film. Every function takes the connection, so the tests can run them on PGlite.

type Sql = postgres.Sql;

export type WatchDate = { movieId: number; watchedAt: Date };

/** The film was marked seen: keeps the first time, so saving the same vote again doesn't move it. */
export async function recordWatchDate(sql: Sql, accountId: number, movieId: number, at: Date = new Date()): Promise<void> {
  await sql`
    insert into watched_movies (account_id, movie_id, watched_at) values (${accountId}, ${movieId}, ${at})
    on conflict (account_id, movie_id) do nothing`;
}

/** The vote was removed: the film is no longer seen. */
export async function forgetWatchDate(sql: Sql, accountId: number, movieId: number): Promise<void> {
  await sql`delete from watched_movies where account_id = ${accountId} and movie_id = ${movieId}`;
}

/** The films seen from `from` (included) to `to` (excluded), oldest first: a year for the Wrapped. */
export async function getWatchDates(sql: Sql, accountId: number, from: Date, to: Date): Promise<WatchDate[]> {
  const rows = await sql<{ movie_id: number; watched_at: Date }[]>`
    select movie_id, watched_at from watched_movies
    where account_id = ${accountId} and watched_at >= ${from} and watched_at < ${to}
    order by watched_at, movie_id`;
  return rows.map((row) => ({ movieId: row.movie_id, watchedAt: row.watched_at }));
}
