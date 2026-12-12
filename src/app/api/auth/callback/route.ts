import { NextResponse, type NextRequest } from "next/server";
import { isLocale } from "@/lib/locales";
import { encodeSession, safeReturnPath, sessionCookie, sessionCookieOptions } from "@/lib/session";
import { createSession, getAccount } from "@/lib/tmdb/account";

// Login, step 3: TMDB comes back with the approved token, which becomes a session. The session id goes
// only into the HttpOnly cookie: never into an address, a log or the page (ADR-0002).
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const rawLocale = params.get("locale") ?? "it";
  const locale = isLocale(rawLocale) ? rawLocale : "it";
  const origin = request.nextUrl.origin;
  const token = params.get("request_token");
  // TMDB adds `denied=true` when the user says no.
  if (!token || params.get("approved") !== "true") {
    return NextResponse.redirect(new URL(`/${locale}/list?login=denied`, origin), 303);
  }
  try {
    const sessionId = await createSession(token);
    const account = await getAccount(sessionId);
    const response = NextResponse.redirect(new URL(safeReturnPath(params.get("next"), locale), origin), 303);
    response.cookies.set(sessionCookie, encodeSession({ accountId: account.id, sessionId }), sessionCookieOptions);
    return response;
  } catch {
    return NextResponse.redirect(new URL(`/${locale}/list?login=failed`, origin), 303);
  }
}
