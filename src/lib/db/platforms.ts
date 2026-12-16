import type postgres from "postgres";

// The platforms each person chose in Preferenze (ADR-0008), per TMDB account: only provider ids. The cookie
// stays the app's source; this copy lets "Stasera insieme" know what the others can watch.

type Sql = postgres.Sql;

/** Saves the account's platforms; the same ones again change nothing. */
export async function saveAccountPlatforms(sql: Sql, accountId: number, platforms: number[]): Promise<void> {
  const ids = [...new Set(platforms)].sort((a, b) => a - b);
  await sql`
    insert into account_platforms (account_id, platforms) values (${accountId}, ${ids})
    on conflict (account_id) do update set platforms = excluded.platforms, updated_at = now()
    where account_platforms.platforms is distinct from excluded.platforms`;
}

/** The platforms of each account that has saved some; the others are missing from the map. */
export async function getAccountPlatforms(sql: Sql, accountIds: number[]): Promise<Map<number, number[]>> {
  if (!accountIds.length) return new Map();
  const rows = await sql<{ account_id: string; platforms: number[] }[]>`
    select account_id, platforms from account_platforms where account_id = any(${accountIds})`;
  // bigint comes back as a string: account ids fit in a number.
  return new Map(rows.map((row) => [Number(row.account_id), row.platforms]));
}
