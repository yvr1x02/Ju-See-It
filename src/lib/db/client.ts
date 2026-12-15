import "server-only";
import postgres from "postgres";
import { ensureSchema } from "./schema";

// The app's only database (ADR-0005): Neon Postgres, just for the shared lists. Server only; the address,
// with its password, is DATABASE_URL and never reaches the browser.

export type Sql = postgres.Sql;

export class DatabaseNotConfiguredError extends Error {
  constructor() {
    super("DATABASE_URL non è impostata.");
    this.name = "DatabaseNotConfiguredError";
  }
}

export function isDatabaseConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(env.DATABASE_URL);
}

// On globalThis: Next.js bundles pages and Route Handlers apart, each with its own copy of this module,
// and they should share one pool per server process.
const shared = globalThis as typeof globalThis & { sharedListsDatabase?: { client: Sql; ready: Promise<void> | null } };

/**
 * The connection, with the tables made the first time (idempotent, once per server process).
 * `prepare: false` because Neon's pooled address (PgBouncer, transaction mode) can't keep prepared statements.
 * A sleeping Neon database wakes up on the first connection: `connect_timeout` leaves it the time.
 */
export async function database(): Promise<Sql> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new DatabaseNotConfiguredError();
  // DATABASE_POOL_MAX only for the e2e tests: their in-memory Postgres takes one connection at a time.
  const max = Number(process.env.DATABASE_POOL_MAX) || 3;
  const state = (shared.sharedListsDatabase ??= {
    client: postgres(url, { prepare: false, max, idle_timeout: 20, connect_timeout: 15, onnotice: () => {} }),
    ready: null,
  });
  state.ready ??= ensureSchema(state.client).catch((error: unknown) => {
    state.ready = null;
    throw error;
  });
  await state.ready;
  return state.client;
}
