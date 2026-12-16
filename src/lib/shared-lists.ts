// Shared lists (ADR-0005): what the app accepts, without the database, so it can be tested alone.

/** The longest name of a shared list, like the TMDB lists. */
export const sharedListNameMaxLength = 60;
/** People in one shared list: it is for a couple or a small group, not a public list. */
export const sharedListMemberLimit = 10;
/** Shared lists one account can be in. */
export const sharedListsPerAccountLimit = 20;
/** Films in one shared list. */
export const sharedListMovieLimit = 500;
/** Films on one page of a shared list: each one is a (cached) request to TMDB. */
export const sharedListPageSize = 20;

/** List ids are UUIDs made by the database. */
export function isSharedListId(value: string | null | undefined): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(value);
}

/** Invite codes: 16 random bytes in base64url, 22 characters. Whoever has the link can join, so it can't be guessed. */
export function newInviteCode(random: (size: number) => Uint8Array = (size) => crypto.getRandomValues(new Uint8Array(size))): string {
  return Buffer.from(random(16)).toString("base64url");
}

export function isInviteCode(value: string | null | undefined): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{22}$/.test(value);
}

/** A name the user typed: trimmed, inner spaces collapsed; null if empty or too long. */
export function cleanListName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.trim().replace(/\s+/g, " ");
  return name && name.length <= sharedListNameMaxLength ? name : null;
}

export function isMovieId(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0 && value < 2 ** 31;
}

/** The page of a shared list in the address (?page=2), within the pages that exist. */
export function sharedListPage(raw: string | string[] | undefined, total: number): { page: number; pages: number } {
  const pages = Math.max(1, Math.ceil(total / sharedListPageSize));
  const value = Number(Array.isArray(raw) ? raw[0] : raw);
  const page = Number.isInteger(value) && value >= 1 ? Math.min(value, pages) : 1;
  return { page, pages };
}

/** How long a film the others added keeps the "Aggiunto di recente" tag, even after the list was opened. */
export const recentlyAddedDays = 7;

/**
 * Whether a film gets the "Aggiunto di recente" tag: someone else added it (or someone who has left), after
 * the person last opened the list or in the last few days. The films one adds oneself are never news.
 */
export function isRecentlyAdded(
  movie: { addedById: number | null; addedAt: Date },
  viewer: { accountId: number; seenAt: Date },
  now: Date = new Date(),
): boolean {
  if (movie.addedById === viewer.accountId) return false;
  const recent = now.getTime() - recentlyAddedDays * 24 * 60 * 60 * 1000;
  return movie.addedAt.getTime() > Math.min(viewer.seenAt.getTime(), recent);
}

/** The films the others added in all the lists since the person last opened each one (the dot in the menu). */
export function sharedListNews(lists: { news: number }[]): number {
  return lists.reduce((total, list) => total + list.news, 0);
}
