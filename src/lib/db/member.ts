import "server-only";
import { createHash } from "node:crypto";
import type { Session } from "@/lib/session";
import { getAccount } from "@/lib/tmdb/account";
import { TmdbUnauthorizedError } from "@/lib/tmdb/client";
import type { Member } from "./shared-lists";

// In the database a person is their TMDB account id (ADR-0005). The id in the session cookie could be edited
// by its owner, so it is never trusted alone: TMDB says whose session it is. The answer is kept in this
// server's memory for a few minutes (never written anywhere), so a page doesn't cost a TMDB call each time.

const memoryMs = 5 * 60 * 1000;
const remembered = new Map<string, { member: Member; until: number }>();

export async function verifiedMember(session: Session, now = Date.now()): Promise<Member> {
  const key = createHash("sha256").update(session.sessionId).digest("hex");
  const known = remembered.get(key);
  if (known && known.until > now) return known.member;
  const account = await getAccount(session.sessionId);
  if (account.id !== session.accountId) throw new TmdbUnauthorizedError("l'account");
  const member = { accountId: account.id, name: account.name || account.username };
  if (remembered.size > 1000) remembered.clear();
  remembered.set(key, { member, until: now + memoryMs });
  return member;
}
