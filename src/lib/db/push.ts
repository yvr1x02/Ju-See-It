import type postgres from "postgres";
import type { Locale } from "@/lib/locales";
import type { PushSubscriptionKeys } from "@/lib/push";

// Where the notifications go (ADR-0009): one row for each device that said yes, with its TMDB account id.

type Sql = postgres.Sql;

export type PushKeys = { publicKey: string; privateKey: string };
export type PushTarget = PushSubscriptionKeys & { locale: Locale };

/** Devices kept for each account: beyond these, the oldest is forgotten. */
export const devicesPerAccount = 10;

/** The app's VAPID keys, made with `generate` the first time. Two servers starting together end up with the same pair. */
export async function getPushKeys(sql: Sql, generate: () => PushKeys): Promise<PushKeys> {
  const read = () => sql<{ public_key: string; private_key: string }[]>`select public_key, private_key from push_keys`;
  let [row] = await read();
  if (!row) {
    const made = generate();
    await sql`insert into push_keys (public_key, private_key) values (${made.publicKey}, ${made.privateKey}) on conflict (id) do nothing`;
    [row] = await read();
  }
  return { publicKey: row.public_key, privateKey: row.private_key };
}

/** Saves a device. The same one again changes account and language, but doesn't make it receive Christmas twice. */
export async function savePushSubscription(sql: Sql, accountId: number, target: PushTarget): Promise<void> {
  await sql`
    insert into push_subscriptions (endpoint, account_id, p256dh, auth, locale)
    values (${target.endpoint}, ${accountId}, ${target.p256dh}, ${target.auth}, ${target.locale})
    on conflict (endpoint) do update
      set account_id = excluded.account_id, p256dh = excluded.p256dh, auth = excluded.auth, locale = excluded.locale`;
  await sql`
    delete from push_subscriptions where endpoint in (
      select endpoint from push_subscriptions where account_id = ${accountId}
      order by created_at desc, endpoint offset ${devicesPerAccount})`;
}

export async function deletePushSubscription(sql: Sql, endpoint: string, accountId?: number): Promise<void> {
  await sql`delete from push_subscriptions where endpoint = ${endpoint} ${accountId === undefined ? sql`` : sql`and account_id = ${accountId}`}`;
}

/** The devices still without this year's Christmas notification, marked in the same step: a second run gets none of them. */
export async function claimChristmas(sql: Sql, year: number): Promise<PushTarget[]> {
  return sql<PushTarget[]>`
    update push_subscriptions set christmas_year = ${year}
    where christmas_year is distinct from ${year}
    returning endpoint, p256dh, auth, locale`;
}

/** Sending failed for now: the next run tries this device again. */
export async function releaseChristmas(sql: Sql, endpoint: string): Promise<void> {
  await sql`update push_subscriptions set christmas_year = null where endpoint = ${endpoint}`;
}
