import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import postgres from "postgres";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { sharedListMemberLimit, sharedListMovieLimit, sharedListsPerAccountLimit } from "@/lib/shared-lists";
import { ensureSchema } from "./schema";
import {
  createSharedList,
  getSharedList,
  getSharedListInvite,
  getSharedLists,
  joinSharedList,
  leaveSharedList,
  markSharedListSeen,
  renewSharedListInvite,
  setInSharedList,
  SharedListLimitError,
  SharedListNotFoundError,
} from "./shared-lists";

// The real SQL on a real (in-memory) Postgres: PGlite, reached through a socket like Neon. PGlite takes
// one connection at a time, so the client keeps to one.
let db: PGlite;
let server: PGLiteSocketServer;
let sql: postgres.Sql;

const julia = { accountId: 4242, name: "Julia" };
const marco = { accountId: 4343, name: "Marco" };
const otherId = "00000000-0000-4000-8000-000000000000";

beforeAll(async () => {
  db = await PGlite.create();
  // Port 0: the system picks a free one.
  server = new PGLiteSocketServer({ db, port: 0, host: "127.0.0.1", maxConnections: 1 });
  await server.start();
  sql = postgres(`postgres://postgres:postgres@${server.getServerConn()}/postgres`, { prepare: false, max: 1, onnotice: () => {} });
  await ensureSchema(sql);
  await ensureSchema(sql); // twice: it must be safe on every start
});

afterAll(async () => {
  await sql.end();
  await server.stop();
  await db.close();
});

beforeEach(async () => {
  await sql`delete from shared_lists`;
});

async function inviteCode(listId: string, accountId = julia.accountId) {
  return (await getSharedList(sql, listId, accountId)).inviteCode;
}

describe("shared lists", () => {
  it("creates a list with its maker in it", async () => {
    const id = await createSharedList(sql, julia, "Da vedere insieme");
    expect(await getSharedLists(sql, julia.accountId)).toEqual([{ id, name: "Da vedere insieme", count: 0, others: [], news: 0 }]);
    const list = await getSharedList(sql, id, julia.accountId);
    expect(list.members).toEqual([julia]);
    expect(list.inviteCode).toMatch(/^[A-Za-z0-9_-]{22}$/);
  });

  it("lets a second account join with the invite and both edit it", async () => {
    const id = await createSharedList(sql, julia, "Da vedere insieme");
    const code = await inviteCode(id);
    expect(await getSharedListInvite(sql, code)).toEqual({ id, name: "Da vedere insieme", members: ["Julia"] });
    expect(await joinSharedList(sql, code, marco)).toBe(id);

    await setInSharedList(sql, id, julia.accountId, 101, true);
    await setInSharedList(sql, id, marco.accountId, 102, true);
    await setInSharedList(sql, id, marco.accountId, 101, true); // already there: nothing changes
    const list = await getSharedList(sql, id, marco.accountId);
    expect(list.members.map((member) => member.name)).toEqual(["Julia", "Marco"]);
    expect(list.movies.map(({ movieId, addedBy }) => ({ movieId, addedBy }))).toEqual([
      { movieId: 102, addedBy: "Marco" },
      { movieId: 101, addedBy: "Julia" },
    ]);
    expect(await getSharedLists(sql, julia.accountId, 102)).toEqual([{ id, name: "Da vedere insieme", count: 2, others: ["Marco"], news: 1, hasMovie: true }]);

    await setInSharedList(sql, id, julia.accountId, 102, false);
    expect((await getSharedList(sql, id, marco.accountId)).movies.map((movie) => movie.movieId)).toEqual([101]);
  });

  it("counts as news only what the others added since the list was last opened", async () => {
    const id = await createSharedList(sql, marco, "Da vedere insieme");
    await setInSharedList(sql, id, marco.accountId, 100, true); // before Julia joins: not news for her
    await joinSharedList(sql, await inviteCode(id, marco.accountId), julia);
    const news = async (accountId: number) => (await getSharedLists(sql, accountId))[0].news;
    expect(await news(julia.accountId)).toBe(0);

    await setInSharedList(sql, id, julia.accountId, 101, true);
    await setInSharedList(sql, id, julia.accountId, 102, true);
    await setInSharedList(sql, id, marco.accountId, 103, true);
    expect(await news(marco.accountId)).toBe(2);
    expect(await news(julia.accountId)).toBe(1); // her own films are not news

    const before = (await getSharedList(sql, id, marco.accountId)).seenAt;
    await markSharedListSeen(sql, id, marco.accountId);
    expect(await news(marco.accountId)).toBe(0);
    expect((await getSharedList(sql, id, marco.accountId)).seenAt.getTime()).toBeGreaterThanOrEqual(before.getTime());
    expect(await news(julia.accountId)).toBe(1);
    const movies = (await getSharedList(sql, id, marco.accountId)).movies;
    expect(movies.find((movie) => movie.movieId === 101)?.addedById).toBe(julia.accountId);

    await expect(markSharedListSeen(sql, otherId, marco.accountId)).rejects.toBeInstanceOf(SharedListNotFoundError);
  });

  it("joining twice keeps one membership and updates the name", async () => {
    const id = await createSharedList(sql, julia, "Lista");
    const code = await inviteCode(id);
    await joinSharedList(sql, code, marco);
    await joinSharedList(sql, code, { ...marco, name: "Marco R." });
    expect((await getSharedList(sql, id, julia.accountId)).members.map((member) => member.name)).toEqual(["Julia", "Marco R."]);
  });

  it("shows nothing to someone not in the list", async () => {
    const id = await createSharedList(sql, julia, "Privata");
    await expect(getSharedList(sql, id, marco.accountId)).rejects.toBeInstanceOf(SharedListNotFoundError);
    await expect(setInSharedList(sql, id, marco.accountId, 101, true)).rejects.toBeInstanceOf(SharedListNotFoundError);
    await expect(renewSharedListInvite(sql, id, marco.accountId)).rejects.toBeInstanceOf(SharedListNotFoundError);
    await expect(leaveSharedList(sql, id, marco.accountId)).rejects.toBeInstanceOf(SharedListNotFoundError);
    await expect(getSharedList(sql, otherId, julia.accountId)).rejects.toBeInstanceOf(SharedListNotFoundError);
    expect(await getSharedLists(sql, marco.accountId)).toEqual([]);
  });

  it("a new invite link replaces the old one", async () => {
    const id = await createSharedList(sql, julia, "Lista");
    const old = await inviteCode(id);
    const code = await renewSharedListInvite(sql, id, julia.accountId);
    expect(code).not.toBe(old);
    await expect(getSharedListInvite(sql, old)).rejects.toBeInstanceOf(SharedListNotFoundError);
    await expect(joinSharedList(sql, old, marco)).rejects.toBeInstanceOf(SharedListNotFoundError);
    expect(await joinSharedList(sql, code, marco)).toBe(id);
  });

  it("leaving keeps the films for the others without the name; the last one deletes the list", async () => {
    const id = await createSharedList(sql, julia, "Lista");
    await joinSharedList(sql, await inviteCode(id), marco);
    await setInSharedList(sql, id, marco.accountId, 103, true);
    await leaveSharedList(sql, id, marco.accountId);
    const list = await getSharedList(sql, id, julia.accountId);
    expect(list.members).toEqual([julia]);
    expect(list.movies.map(({ movieId, addedBy }) => ({ movieId, addedBy }))).toEqual([{ movieId: 103, addedBy: null }]);
    const [{ count }] = await sql<{ count: number }[]>`select count(*)::int as count from shared_list_movies where added_by = ${marco.accountId}`;
    expect(count).toBe(0);

    await leaveSharedList(sql, id, julia.accountId);
    const rows = await sql`select 1 from shared_lists where id = ${id}`;
    expect(rows.length).toBe(0);
  });

  it("keeps to the limits", async () => {
    const id = await createSharedList(sql, julia, "Piena");
    const code = await inviteCode(id);
    for (let index = 1; index < sharedListMemberLimit; index++) await joinSharedList(sql, code, { accountId: 9000 + index, name: `P${index}` });
    await expect(joinSharedList(sql, code, marco)).rejects.toEqual(new SharedListLimitError("members"));

    await sql`insert into shared_list_movies (list_id, movie_id) select ${id}, n from generate_series(1, ${sharedListMovieLimit}) n`;
    await expect(setInSharedList(sql, id, julia.accountId, 999999, true)).rejects.toEqual(new SharedListLimitError("movies"));
    await setInSharedList(sql, id, julia.accountId, 1, true); // already in: no limit to hit

    for (let index = 1; index < sharedListsPerAccountLimit; index++) await createSharedList(sql, julia, `Lista ${index}`);
    await expect(createSharedList(sql, julia, "Una di troppo")).rejects.toEqual(new SharedListLimitError("lists"));
  });
});
