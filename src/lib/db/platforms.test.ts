import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import postgres from "postgres";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { getAccountPlatforms, saveAccountPlatforms } from "./platforms";
import { ensureSchema } from "./schema";

// The real SQL on an in-memory Postgres, as in shared-lists.test.ts.
let db: PGlite;
let server: PGLiteSocketServer;
let sql: postgres.Sql;

const julia = 4242;
const marco = 4343;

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
  await sql`delete from account_platforms`;
});

describe("account platforms", () => {
  it("keeps the last platforms of each account, without duplicates", async () => {
    await saveAccountPlatforms(sql, julia, [337, 8, 8]);
    await saveAccountPlatforms(sql, marco, [119]);
    await saveAccountPlatforms(sql, marco, [8]);
    expect(await getAccountPlatforms(sql, [julia, marco])).toEqual(
      new Map([
        [julia, [8, 337]],
        [marco, [8]],
      ]),
    );
  });

  it("leaves out the accounts that never saved any", async () => {
    await saveAccountPlatforms(sql, julia, [8]);
    expect(await getAccountPlatforms(sql, [marco])).toEqual(new Map());
    expect(await getAccountPlatforms(sql, [])).toEqual(new Map());
  });

  it("doesn't touch the row when nothing changed", async () => {
    await saveAccountPlatforms(sql, julia, [8]);
    const [before] = await sql<{ updated_at: Date }[]>`select updated_at from account_platforms`;
    await saveAccountPlatforms(sql, julia, [8]);
    const [after] = await sql<{ updated_at: Date }[]>`select updated_at from account_platforms`;
    expect(after.updated_at).toEqual(before.updated_at);
  });
});
