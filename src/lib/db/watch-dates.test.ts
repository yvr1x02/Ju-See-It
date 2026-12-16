import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import postgres from "postgres";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { ensureSchema } from "./schema";
import { forgetWatchDate, getWatchDates, recordWatchDate } from "./watch-dates";

// The real SQL on an in-memory Postgres, as in shared-lists.test.ts.
let db: PGlite;
let server: PGLiteSocketServer;
let sql: postgres.Sql;

const julia = 4242;
const marco = 4343;
const year2027 = [new Date("2027-01-01T00:00:00+01:00"), new Date("2028-01-01T00:00:00+01:00")] as const;

beforeAll(async () => {
  db = await PGlite.create();
  server = new PGLiteSocketServer({ db, port: 0, host: "127.0.0.1", maxConnections: 1 });
  await server.start();
  sql = postgres(`postgres://postgres:postgres@${server.getServerConn()}/postgres`, { prepare: false, max: 1, onnotice: () => {} });
  await ensureSchema(sql);
});

afterAll(async () => {
  await sql.end();
  await server.stop();
  await db.close();
});

beforeEach(async () => {
  await sql`delete from watched_movies`;
});

describe("watch dates", () => {
  it("keeps the day of each film, per account and per year", async () => {
    await recordWatchDate(sql, julia, 101, new Date("2026-12-31T22:00:00Z"));
    await recordWatchDate(sql, julia, 102, new Date("2027-03-14T20:30:00Z"));
    await recordWatchDate(sql, julia, 103, new Date("2027-01-05T21:00:00Z"));
    await recordWatchDate(sql, marco, 104, new Date("2027-02-01T21:00:00Z"));

    expect(await getWatchDates(sql, julia, ...year2027)).toEqual([
      { movieId: 103, watchedAt: new Date("2027-01-05T21:00:00Z") },
      { movieId: 102, watchedAt: new Date("2027-03-14T20:30:00Z") },
    ]);
    expect((await getWatchDates(sql, marco, ...year2027)).map((row) => row.movieId)).toEqual([104]);
  });

  it("keeps the first day when the film is saved again", async () => {
    await recordWatchDate(sql, julia, 101, new Date("2027-01-05T21:00:00Z"));
    await recordWatchDate(sql, julia, 101, new Date("2027-06-01T21:00:00Z"));
    expect(await getWatchDates(sql, julia, ...year2027)).toEqual([{ movieId: 101, watchedAt: new Date("2027-01-05T21:00:00Z") }]);
  });

  it("forgets the film when its vote is removed", async () => {
    await recordWatchDate(sql, julia, 101, new Date("2027-01-05T21:00:00Z"));
    await forgetWatchDate(sql, julia, 101);
    await forgetWatchDate(sql, julia, 999); // not there: nothing happens
    expect(await getWatchDates(sql, julia, ...year2027)).toEqual([]);
  });
});
