import "server-only";
import type { Session } from "@/lib/session";
import { commonPlatforms } from "@/lib/tonight";
import { database, isDatabaseConfigured } from "./client";
import { verifiedMember } from "./member";
import { getAccountPlatforms, saveAccountPlatforms } from "./platforms";
import { getSharedList, getSharedLists } from "./shared-lists";

// "Stasera insieme" (ADR-0008): a shared list and the platforms everyone in it has.

export type Together = {
  lists: { id: string; name: string }[];
  /** The list chosen, or the first one. */
  list: { id: string; name: string; movieIds: number[] };
  /** The platforms everyone has (or what is known of them). */
  platforms: number[];
  /** Who in the list hasn't chosen platforms yet: theirs don't count. */
  withoutPlatforms: string[];
};

/**
 * The person's shared lists, with the chosen one's films and platforms; null without a database, a list or a
 * problem (Stasera works as before). Saves the person's own platforms on the way, so the others see them.
 */
export async function loadTogether(session: Session, platforms: number[], wanted: string | null): Promise<Together | null> {
  if (!isDatabaseConfigured()) return null;
  try {
    const member = await verifiedMember(session);
    const sql = await database();
    await saveAccountPlatforms(sql, member.accountId, platforms);
    const lists = await getSharedLists(sql, member.accountId);
    const chosen = lists.find((list) => list.id === wanted) ?? lists[0];
    if (!chosen) return null;
    const list = await getSharedList(sql, chosen.id, member.accountId);
    const others = list.members.filter((person) => person.accountId !== member.accountId);
    const saved = await getAccountPlatforms(sql, others.map((person) => person.accountId));
    return {
      lists: lists.map(({ id, name }) => ({ id, name })),
      list: { id: list.id, name: list.name, movieIds: list.movies.map((movie) => movie.movieId) },
      platforms: commonPlatforms(platforms, others.map((person) => saved.get(person.accountId))),
      withoutPlatforms: others.filter((person) => !saved.get(person.accountId)?.length).map((person) => person.name),
    };
  } catch {
    return null;
  }
}

/** After Preferenze: the others see the new platforms in "Stasera insieme". A problem changes nothing else. */
export async function shareMyPlatforms(session: Session, platforms: number[]): Promise<void> {
  if (!isDatabaseConfigured()) return;
  try {
    await saveAccountPlatforms(await database(), (await verifiedMember(session)).accountId, platforms);
  } catch {
    // The cookie is saved; the copy catches up the next time Stasera is opened.
  }
}
