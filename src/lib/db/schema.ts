import type postgres from "postgres";

// The tables of the shared lists (ADR-0005), of the watch dates (ADR-0007), of the platforms (ADR-0008) and of the notifications
// (ADR-0009). Only ids, dates and the names
// people show on TMDB: titles, posters and the rest of a film are always read from TMDB.
const statements = [
  `create table if not exists shared_lists (
    id uuid primary key default gen_random_uuid(),
    name text not null check (char_length(name) between 1 and 60),
    invite_code text not null unique,
    created_at timestamptz not null default now()
  )`,
  `create table if not exists shared_list_members (
    list_id uuid not null references shared_lists (id) on delete cascade,
    account_id bigint not null,
    display_name text not null,
    joined_at timestamptz not null default now(),
    primary key (list_id, account_id)
  )`,
  // When the person last opened the list: films the others added after it are news (the dot in the menu).
  `alter table shared_list_members add column if not exists seen_at timestamptz not null default now()`,
  `create index if not exists shared_list_members_account on shared_list_members (account_id)`,
  `create table if not exists shared_list_movies (
    list_id uuid not null references shared_lists (id) on delete cascade,
    movie_id integer not null check (movie_id > 0),
    added_by bigint,
    added_at timestamptz not null default now(),
    primary key (list_id, movie_id)
  )`,
  // The day a film was marked seen (ADR-0007): TMDB keeps the vote but not when it was given. For the Wrapped.
  `create table if not exists watched_movies (
    account_id bigint not null,
    movie_id integer not null check (movie_id > 0),
    watched_at timestamptz not null default now(),
    primary key (account_id, movie_id)
  )`,
  // The platforms each person chose in Preferenze (ADR-0008): "Stasera insieme" needs the others' too.
  `create table if not exists account_platforms (
    account_id bigint primary key,
    platforms integer[] not null,
    updated_at timestamptz not null default now()
  )`,
  // Notifications (ADR-0009): where each device that said yes receives them, and the year of its last Christmas one.
  `create table if not exists push_subscriptions (
    endpoint text primary key,
    account_id bigint not null,
    p256dh text not null,
    auth text not null,
    locale text not null,
    christmas_year integer,
    created_at timestamptz not null default now()
  )`,
  `create index if not exists push_subscriptions_account on push_subscriptions (account_id)`,
  // The one key pair that signs them (VAPID), made by the app the first time.
  `create table if not exists push_keys (
    id integer primary key default 1 check (id = 1),
    public_key text not null,
    private_key text not null
  )`,
];

/** Makes the tables if they are missing: safe to run on every start. */
export async function ensureSchema(sql: postgres.Sql): Promise<void> {
  for (const statement of statements) await sql.unsafe(statement);
}
