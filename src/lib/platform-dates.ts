// "Scade dalla piattaforma" and "Nuovo sulle tue piattaforme" in the Home (ADR-0006): the dates come from
// the Streaming Availability API, the films from the user's lists. Pure and tested; the Home fetches.

/** One way to watch a film in Italy, as Streaming Availability gives it, reduced to what the Home needs. */
export type StreamingOption = {
  service: { id: string; name: string };
  type: string;
  /** Last day to watch, in seconds since 1970 (Unix time), when the platform announced it. */
  expiresOn?: number;
  /** The platform says it leaves within a month, with or without a date. */
  expiresSoon: boolean;
  /** When Streaming Availability first saw the film on the platform, in seconds since 1970. */
  availableSince: number;
};

export type Platform = { id: number; name: string };

/**
 * Streaming Availability's services in Italy and the TMDB platforms they are (TMDB ids, as in the
 * Preferences). A service not listed here is matched by name.
 */
const tmdbIdsOfService: Record<string, number[]> = {
  netflix: [8, 1796],
  prime: [119, 2100],
  disney: [337],
  apple: [350],
  now: [39],
  mubi: [11],
  paramount: [531],
  curiosity: [190],
  zee5: [232],
};

const simplified = (name: string) =>
  name
    .toLowerCase()
    .replace(/\+/g, "plus")
    .replace(/[^a-z0-9]/g, "");

/** The user's platform that is this service, or null. */
export function platformOfService(service: { id: string; name: string }, mine: Platform[]): Platform | null {
  const ids = tmdbIdsOfService[service.id];
  if (ids) return mine.find((platform) => ids.includes(platform.id)) ?? null;
  const name = simplified(service.name);
  return mine.find((platform) => simplified(platform.name) === name) ?? null;
}

/** Only what a subscription or a free platform offers: rent, buy and channels on top of a platform are left out. */
const included = (option: StreamingOption) => option.type === "subscription" || option.type === "free";

const day = 24 * 60 * 60 * 1000;

export type Leaving<M> = { movie: M; platform: Platform; until: Date | null };

/**
 * The films that leave one of the user's platforms in the next `days` days, soonest first; those the platform
 * says are leaving soon without a date come last. A film is listed once, with the platform it leaves first,
 * and only if no other of the user's platforms keeps it.
 */
export function leavingSoon<M>(movies: M[], options: StreamingOption[][], mine: Platform[], now: Date, days = 30, limit = 12): Leaving<M>[] {
  const horizon = now.getTime() + days * day;
  const found: Leaving<M>[] = [];
  movies.forEach((movie, index) => {
    const owned = (options[index] ?? []).filter(included).flatMap((option) => {
      const platform = platformOfService(option.service, mine);
      return platform ? [{ option, platform }] : [];
    });
    if (!owned.length) return;
    const leaving = owned.filter(({ option }) => {
      if (option.expiresOn === undefined) return option.expiresSoon;
      const until = option.expiresOn * 1000;
      return until >= startOfDay(now) && until <= horizon;
    });
    // Still on another of the user's platforms after this one: nothing to hurry for.
    if (leaving.length < owned.length) return;
    leaving.sort((a, b) => (a.option.expiresOn ?? Infinity) - (b.option.expiresOn ?? Infinity));
    const first = leaving[0];
    found.push({ movie, platform: first.platform, until: first.option.expiresOn === undefined ? null : new Date(first.option.expiresOn * 1000) });
  });
  return found
    .sort((a, b) => (a.until?.getTime() ?? Infinity) - (b.until?.getTime() ?? Infinity))
    .slice(0, limit);
}

export type Arrived<M> = { movie: M; platform: Platform; since: Date };

/**
 * The films that came to one of the user's platforms in the last `days` days, newest first. A film that was
 * already on another of the user's platforms before isn't new for them.
 */
export function newOnMyPlatforms<M>(movies: M[], options: StreamingOption[][], mine: Platform[], now: Date, days = 14, limit = 12): Arrived<M>[] {
  const from = startOfDay(now) - days * day;
  const found: Arrived<M>[] = [];
  movies.forEach((movie, index) => {
    const owned = (options[index] ?? []).filter(included).flatMap((option) => {
      const platform = platformOfService(option.service, mine);
      return platform ? [{ option, platform }] : [];
    });
    if (!owned.length) return;
    const earliest = owned.reduce((best, entry) => (entry.option.availableSince < best.option.availableSince ? entry : best));
    const since = earliest.option.availableSince * 1000;
    if (since >= from && since <= now.getTime()) found.push({ movie, platform: earliest.platform, since: new Date(since) });
  });
  return found.sort((a, b) => b.since.getTime() - a.since.getTime()).slice(0, limit);
}

function startOfDay(date: Date): number {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

/** The films of the lists in one row: the watchlist first, then the shared lists' films it doesn't have, at most `limit`. */
export function filmsToCheck(watchlist: number[], shared: number[], limit: number): number[] {
  return [...new Set([...watchlist, ...shared])].slice(0, limit);
}

export type PlatformNews<M> =
  | { kind: "leaving"; movie: M; platform: Platform; date: Date | null }
  | { kind: "new"; movie: M; platform: Platform; date: Date }
  | { kind: "available"; movie: M; platform: Platform };

/**
 * "Sulle tue piattaforme" in the Home: one list instead of three rows. What leaves first, then what just
 * arrived, then the rest of the list that is on the user's platforms; each film once, in its most urgent role.
 */
export function myPlatformsDigest<M extends { id: number }>(
  leaving: Leaving<M>[],
  arrived: Arrived<M>[],
  available: { movie: M; platform: Platform }[],
  limit = 8,
): PlatformNews<M>[] {
  const seen = new Set<number>();
  const items: PlatformNews<M>[] = [];
  const add = (item: PlatformNews<M>) => {
    if (seen.has(item.movie.id)) return;
    seen.add(item.movie.id);
    items.push(item);
  };
  leaving.forEach(({ movie, platform, until }) => add({ kind: "leaving", movie, platform, date: until }));
  arrived.forEach(({ movie, platform, since }) => add({ kind: "new", movie, platform, date: since }));
  available.forEach(({ movie, platform }) => add({ kind: "available", movie, platform }));
  return items.slice(0, limit);
}
