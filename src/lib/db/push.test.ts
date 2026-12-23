import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import postgres from "postgres";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { sendChristmas } from "../push-christmas";
import { claimChristmas, deletePushSubscription, devicesPerAccount, getPushKeys, savePushSubscription, type PushTarget } from "./push";
import { ensureSchema } from "./schema";

// The real SQL on an in-memory Postgres, as in shared-lists.test.ts.
let db: PGlite;
let server: PGLiteSocketServer;
let sql: postgres.Sql;

const julia = 4242;
const marco = 4343;
const device = (name: string, locale: PushTarget["locale"] = "it"): PushTarget => ({
  endpoint: `https://web.push.apple.com/${name}`,
  p256dh: "p",
  auth: "a",
  locale,
});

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
  await sql`delete from push_subscriptions`;
  await sql`delete from push_keys`;
});

describe("push keys", () => {
  it("are made once and then stay the same", async () => {
    const first = await getPushKeys(sql, () => ({ publicKey: "pub1", privateKey: "priv1" }));
    const second = await getPushKeys(sql, () => ({ publicKey: "pub2", privateKey: "priv2" }));
    expect(first).toEqual({ publicKey: "pub1", privateKey: "priv1" });
    expect(second).toEqual(first);
  });
});

describe("push subscriptions", () => {
  it("only the account's own device can be removed by it", async () => {
    await savePushSubscription(sql, julia, device("phone"));
    await deletePushSubscription(sql, device("phone").endpoint, marco);
    expect(await sql`select 1 from push_subscriptions`).toHaveLength(1);
    await deletePushSubscription(sql, device("phone").endpoint, julia);
    expect(await sql`select 1 from push_subscriptions`).toHaveLength(0);
  });

  it("keeps a limited number of devices for each account", async () => {
    await savePushSubscription(sql, marco, device("marco"));
    for (let index = 0; index < devicesPerAccount + 2; index += 1) await savePushSubscription(sql, julia, device(`phone${index}`));
    const rows = await sql<{ endpoint: string }[]>`select endpoint from push_subscriptions where account_id = ${julia}`;
    expect(rows).toHaveLength(devicesPerAccount);
    expect(rows.map((row) => row.endpoint)).not.toContain(device("phone0").endpoint);
    expect(await sql`select 1 from push_subscriptions where account_id = ${marco}`).toHaveLength(1);
  });
});

describe("Christmas notification", () => {
  it("reaches each device once a year, in its language, even if it is saved again", async () => {
    await savePushSubscription(sql, julia, device("phone", "pl"));
    const sent: string[] = [];
    const send = async (target: PushTarget) => void sent.push(`${target.endpoint} ${target.locale}`);
    expect(await sendChristmas(sql, 2026, send)).toEqual({ sent: 1, failed: 0 });
    await savePushSubscription(sql, julia, device("phone", "pl"));
    expect(await sendChristmas(sql, 2026, send)).toEqual({ sent: 0, failed: 0 });
    expect(sent).toEqual([`${device("phone").endpoint} pl`]);
    expect(await claimChristmas(sql, 2027)).toHaveLength(1);
  });

  it("tries again a device that failed, and forgets one that is gone", async () => {
    await savePushSubscription(sql, julia, device("busy"));
    await savePushSubscription(sql, marco, device("gone"));
    const result = await sendChristmas(sql, 2026, async (target) => {
      throw Object.assign(new Error("refused"), { statusCode: target.endpoint.endsWith("gone") ? 410 : 503 });
    });
    expect(result).toEqual({ sent: 0, failed: 2 });
    expect((await claimChristmas(sql, 2026)).map((target) => target.endpoint)).toEqual([device("busy").endpoint]);
    expect(await sql`select 1 from push_subscriptions`).toHaveLength(1);
  });
});
