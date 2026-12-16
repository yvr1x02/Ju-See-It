import type postgres from "postgres";
import { newInviteCode, sharedListMemberLimit, sharedListMovieLimit, sharedListsPerAccountLimit } from "@/lib/shared-lists";

// The shared lists in the database (ADR-0005). Every function takes the connection, so the tests can run
// them on an in-memory Postgres (PGlite). Whoever isn't in a list gets "not found", never its content.

type Sql = postgres.Sql;
/** A connection or an open transaction. */
type Query = postgres.Sql | postgres.TransactionSql;

/** Who is acting: the TMDB account, checked with TMDB by the caller, and the name shown to the others. */
export type Member = { accountId: number; name: string };

/** `news`: films the others added since the person last opened the list. */
export type SharedListSummary = { id: string; name: string; count: number; others: string[]; news: number; hasMovie?: boolean };
/** `addedById` is null when whoever added the film has left the list. */
export type SharedListMovie = { movieId: number; addedBy: string | null; addedById: number | null; addedAt: Date };
export type SharedList = {
  id: string;
  name: string;
  inviteCode: string;
  members: { accountId: number; name: string }[];
  movies: SharedListMovie[];
  /** When the person asking last opened the list (before this time). */
  seenAt: Date;
};
export type SharedListInvite = { id: string; name: string; members: string[] };

export class SharedListNotFoundError extends Error {
  constructor() {
    super("Lista condivisa non trovata.");
    this.name = "SharedListNotFoundError";
  }
}

/** A limit of lib/shared-lists.ts was reached: too many lists for the account, people or films in the list. */
export class SharedListLimitError extends Error {
  constructor(readonly kind: "lists" | "members" | "movies") {
    super(`Limite raggiunto: ${kind}.`);
    this.name = "SharedListLimitError";
  }
}

async function countLists(sql: Query, accountId: number): Promise<number> {
  const [row] = await sql<{ count: number }[]>`select count(*)::int as count from shared_list_members where account_id = ${accountId}`;
  return row.count;
}

export async function isSharedListMember(sql: Query, listId: string, accountId: number): Promise<boolean> {
  const rows = await sql`select 1 from shared_list_members where list_id = ${listId} and account_id = ${accountId}`;
  return rows.length > 0;
}

/** The lists the account is in, oldest first; with a film, whether it is in each one. */
export async function getSharedLists(sql: Sql, accountId: number, movieId?: number): Promise<SharedListSummary[]> {
  const rows = await sql<{ id: string; name: string; count: number; others: string[]; news: number; has_movie: boolean }[]>`
    select l.id, l.name,
      (select count(*)::int from shared_list_movies m where m.list_id = l.id) as count,
      (select count(*)::int from shared_list_movies m
        where m.list_id = l.id and m.added_at > me.seen_at and m.added_by is distinct from ${accountId}) as news,
      (select coalesce(array_agg(x.display_name order by x.joined_at), '{}')
        from shared_list_members x where x.list_id = l.id and x.account_id <> ${accountId}) as others,
      exists (select 1 from shared_list_movies m where m.list_id = l.id and m.movie_id = ${movieId ?? 0}) as has_movie
    from shared_lists l
    join shared_list_members me on me.list_id = l.id and me.account_id = ${accountId}
    order by me.joined_at, l.id`;
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    count: row.count,
    others: row.others,
    news: row.news,
    ...(movieId ? { hasMovie: row.has_movie } : {}),
  }));
}

export async function createSharedList(sql: Sql, member: Member, name: string): Promise<string> {
  return sql.begin(async (tx) => {
    if ((await countLists(tx, member.accountId)) >= sharedListsPerAccountLimit) throw new SharedListLimitError("lists");
    const [list] = await tx<{ id: string }[]>`insert into shared_lists (name, invite_code) values (${name}, ${newInviteCode()}) returning id`;
    await tx`insert into shared_list_members (list_id, account_id, display_name) values (${list.id}, ${member.accountId}, ${member.name})`;
    return list.id;
  });
}

/** One list with its people and films (newest first), only for someone in it. */
export async function getSharedList(sql: Sql, listId: string, accountId: number): Promise<SharedList> {
  const [list] = await sql<{ id: string; name: string; invite_code: string; seen_at: Date }[]>`
    select l.id, l.name, l.invite_code, me.seen_at from shared_lists l
    join shared_list_members me on me.list_id = l.id and me.account_id = ${accountId}
    where l.id = ${listId}`;
  if (!list) throw new SharedListNotFoundError();
  const [members, movies] = await Promise.all([
    sql<{ account_id: string; display_name: string }[]>`
      select account_id, display_name from shared_list_members where list_id = ${listId} order by joined_at, account_id`,
    sql<{ movie_id: number; added_by: string | null; added_by_id: string | null; added_at: Date }[]>`
      select m.movie_id, x.display_name as added_by, m.added_by as added_by_id, m.added_at from shared_list_movies m
      left join shared_list_members x on x.list_id = m.list_id and x.account_id = m.added_by
      where m.list_id = ${listId} order by m.added_at desc, m.movie_id desc`,
  ]);
  return {
    id: list.id,
    name: list.name,
    inviteCode: list.invite_code,
    // bigint comes back as a string: account ids fit in a number.
    members: members.map((row) => ({ accountId: Number(row.account_id), name: row.display_name })),
    movies: movies.map((row) => ({
      movieId: row.movie_id,
      addedBy: row.added_by,
      addedById: row.added_by_id === null ? null : Number(row.added_by_id),
      addedAt: row.added_at,
    })),
    seenAt: list.seen_at,
  };
}

/** The person opened the list: what the others added so far is no longer news. */
export async function markSharedListSeen(sql: Sql, listId: string, accountId: number): Promise<void> {
  const rows = await sql`update shared_list_members set seen_at = now() where list_id = ${listId} and account_id = ${accountId} returning 1`;
  if (!rows.length) throw new SharedListNotFoundError();
}

/** Puts a film in the list or takes it out. Doing it twice changes nothing. */
export async function setInSharedList(sql: Sql, listId: string, accountId: number, movieId: number, present: boolean): Promise<void> {
  await sql.begin(async (tx) => {
    if (!(await isSharedListMember(tx, listId, accountId))) throw new SharedListNotFoundError();
    if (!present) {
      await tx`delete from shared_list_movies where list_id = ${listId} and movie_id = ${movieId}`;
      return;
    }
    const [row] = await tx<{ count: number; here: boolean }[]>`
      select count(*)::int as count, bool_or(movie_id = ${movieId}) as here from shared_list_movies where list_id = ${listId}`;
    if (row.here) return;
    if (row.count >= sharedListMovieLimit) throw new SharedListLimitError("movies");
    await tx`insert into shared_list_movies (list_id, movie_id, added_by) values (${listId}, ${movieId}, ${accountId}) on conflict do nothing`;
  });
}

/**
 * Leaves the list. The films stay for the others, without the name of who added them; the last one to leave
 * deletes the list.
 */
export async function leaveSharedList(sql: Sql, listId: string, accountId: number): Promise<void> {
  await sql.begin(async (tx) => {
    const gone = await tx`delete from shared_list_members where list_id = ${listId} and account_id = ${accountId} returning 1`;
    if (!gone.length) throw new SharedListNotFoundError();
    await tx`update shared_list_movies set added_by = null where list_id = ${listId} and added_by = ${accountId}`;
    await tx`delete from shared_lists where id = ${listId} and not exists (select 1 from shared_list_members where list_id = ${listId})`;
  });
}

/** What the invite page shows before joining: the name of the list and who is in it. */
export async function getSharedListInvite(sql: Sql, code: string): Promise<SharedListInvite> {
  const [list] = await sql<{ id: string; name: string; members: string[] }[]>`
    select l.id, l.name,
      (select coalesce(array_agg(x.display_name order by x.joined_at), '{}') from shared_list_members x where x.list_id = l.id) as members
    from shared_lists l where l.invite_code = ${code}`;
  if (!list) throw new SharedListNotFoundError();
  return { id: list.id, name: list.name, members: list.members };
}

/** Joins with the invite code; someone already in the list just gets there (and their name is updated). */
export async function joinSharedList(sql: Sql, code: string, member: Member): Promise<string> {
  return sql.begin(async (tx) => {
    const [list] = await tx<{ id: string; members: number }[]>`
      select l.id, (select count(*)::int from shared_list_members x where x.list_id = l.id) as members
      from shared_lists l where l.invite_code = ${code} for update`;
    if (!list) throw new SharedListNotFoundError();
    const updated = await tx`
      update shared_list_members set display_name = ${member.name}
      where list_id = ${list.id} and account_id = ${member.accountId} returning 1`;
    if (updated.length) return list.id;
    if (list.members >= sharedListMemberLimit) throw new SharedListLimitError("members");
    if ((await countLists(tx, member.accountId)) >= sharedListsPerAccountLimit) throw new SharedListLimitError("lists");
    await tx`insert into shared_list_members (list_id, account_id, display_name) values (${list.id}, ${member.accountId}, ${member.name})`;
    return list.id;
  });
}

/** A new invite link: the old one stops working (for a link sent to the wrong person). */
export async function renewSharedListInvite(sql: Sql, listId: string, accountId: number): Promise<string> {
  const code = newInviteCode();
  const rows = await sql`
    update shared_lists set invite_code = ${code}
    where id = ${listId} and exists (select 1 from shared_list_members where list_id = ${listId} and account_id = ${accountId})
    returning 1`;
  if (!rows.length) throw new SharedListNotFoundError();
  return code;
}
