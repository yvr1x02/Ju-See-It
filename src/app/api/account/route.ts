import { NextResponse } from "next/server";
import { getSession } from "@/lib/session-server";
import { getAccount } from "@/lib/tmdb/account";
import { TmdbUnauthorizedError } from "@/lib/tmdb/client";

export type AccountInfo = { loggedIn: false } | { loggedIn: true; name: string };

// Who is logged in, for the header and the greeting: so the pages that are the same for everyone (Home)
// can stay static. Only the display name leaves the server, never the session.
export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json<AccountInfo>({ loggedIn: false }, { headers: { "Cache-Control": "private, no-store" } });
  try {
    const account = await getAccount(session.sessionId);
    return NextResponse.json<AccountInfo>(
      { loggedIn: true, name: account.name || account.username },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    if (error instanceof TmdbUnauthorizedError) return NextResponse.json<AccountInfo>({ loggedIn: false }, { headers: { "Cache-Control": "private, no-store" } });
    return NextResponse.json({ error: "unavailable" }, { status: 502 });
  }
}
