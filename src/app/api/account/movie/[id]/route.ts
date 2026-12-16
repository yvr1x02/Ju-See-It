import { after, NextResponse, type NextRequest } from "next/server";
import { database, isDatabaseConfigured } from "@/lib/db/client";
import { verifiedMember } from "@/lib/db/member";
import { forgetWatchDate, recordWatchDate } from "@/lib/db/watch-dates";
import { isRating } from "@/lib/list";
import { isSameOrigin, type Session } from "@/lib/session";
import { getSession } from "@/lib/session-server";
import {
  deleteRating,
  getAccountStates,
  rateMovie,
  setFavorite,
  setWatchlist,
  type AccountStates,
} from "@/lib/tmdb/account";
import { TmdbRateLimitError, TmdbUnauthorizedError } from "@/lib/tmdb/client";
import { watchDateChange, type WatchDateChange } from "@/lib/watch-dates";

export type MovieAction =
  | { action: "watchlist"; value: boolean }
  | { action: "favorite"; value: boolean }
  | { action: "rate"; value: number }
  | { action: "unrate" };

export type MovieActionResult = { states: AccountStates; removedFromWatchlist: boolean };

function parseAction(body: unknown): MovieAction | null {
  if (typeof body !== "object" || body === null) return null;
  const { action, value } = body as { action?: unknown; value?: unknown };
  if ((action === "watchlist" || action === "favorite") && typeof value === "boolean") return { action, value };
  if (action === "rate" && typeof value === "number" && isRating(value)) return { action, value };
  if (action === "unrate") return { action };
  return null;
}

/**
 * Saves or forgets the day the film was seen (ADR-0007), after the answer: the vote is already on TMDB, so a
 * sleeping or missing database never slows it down or makes it fail. The account is checked with TMDB.
 */
function updateWatchDate(session: Session, movieId: number, change: WatchDateChange) {
  if (!change || !isDatabaseConfigured()) return;
  const at = new Date();
  after(async () => {
    try {
      const { accountId } = await verifiedMember(session);
      const sql = await database();
      if (change === "record") await recordWatchDate(sql, accountId, movieId, at);
      else await forgetWatchDate(sql, accountId, movieId);
    } catch (error) {
      console.error("Watch date:", error instanceof Error ? error.message : error);
    }
  });
}

const privateHeaders = { "Cache-Control": "private, no-store" };

// Where the film is in the user's list, for the quick actions on a poster (long press): read when they open.
export async function GET(_request: NextRequest, { params }: RouteContext<"/api/account/movie/[id]">) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "login" }, { status: 401, headers: privateHeaders });
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: "request" }, { status: 400, headers: privateHeaders });
  try {
    return NextResponse.json<AccountStates>(await getAccountStates(session, id), { headers: privateHeaders });
  } catch (error) {
    if (error instanceof TmdbUnauthorizedError) return NextResponse.json({ error: "login" }, { status: 401, headers: privateHeaders });
    if (error instanceof TmdbRateLimitError) return NextResponse.json({ error: "rateLimit", retryAfter: error.retryAfter }, { status: 429, headers: privateHeaders });
    return NextResponse.json({ error: "unavailable" }, { status: 502, headers: privateHeaders });
  }
}

// Changes to the user's list (ADR-0002): only from this site's pages, only with a session.
export async function POST(request: NextRequest, { params }: RouteContext<"/api/account/movie/[id]">) {
  if (!isSameOrigin(request.headers.get("origin"), request.url)) {
    return NextResponse.json({ error: "origin" }, { status: 403 });
  }
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "login" }, { status: 401 });
  const id = Number((await params).id);
  const action = parseAction(await request.json().catch(() => null));
  if (!Number.isInteger(id) || id <= 0 || !action) return NextResponse.json({ error: "request" }, { status: 400 });

  try {
    // The new states are worked out here rather than read again: TMDB may take a moment to show a change.
    const states = await getAccountStates(session, id);
    const dateChange = watchDateChange(states.rating, action);
    let removedFromWatchlist = false;
    if (action.action === "watchlist") {
      await setWatchlist(session, id, action.value);
      states.watchlist = action.value;
    } else if (action.action === "favorite") {
      await setFavorite(session, id, action.value);
      states.favorite = action.value;
    } else if (action.action === "unrate") {
      await deleteRating(session, id);
      states.rating = null;
    } else {
      await rateMovie(session, id, action.value);
      states.rating = action.value;
      // A watched film leaves "Da vedere" (SPEC, section "Stati").
      if (states.watchlist) {
        await setWatchlist(session, id, false);
        states.watchlist = false;
        removedFromWatchlist = true;
      }
    }
    updateWatchDate(session, id, dateChange);
    return NextResponse.json<MovieActionResult>({ states, removedFromWatchlist });
  } catch (error) {
    if (error instanceof TmdbUnauthorizedError) return NextResponse.json({ error: "login" }, { status: 401 });
    if (error instanceof TmdbRateLimitError) return NextResponse.json({ error: "rateLimit", retryAfter: error.retryAfter }, { status: 429 });
    return NextResponse.json({ error: "unavailable" }, { status: 502 });
  }
}
