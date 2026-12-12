import { NextResponse, type NextRequest } from "next/server";
import { isLocale } from "@/lib/locales";
import { isSameOrigin, parseSession, sessionCookie } from "@/lib/session";
import { deleteSession } from "@/lib/tmdb/account";

// Logout from a form of the app: only from this site (Origin), then TMDB forgets the session too.
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request.headers.get("origin"), request.url)) {
    return NextResponse.json({ error: "origin" }, { status: 403 });
  }
  const form = await request.formData().catch(() => null);
  const rawLocale = String(form?.get("locale") ?? "it");
  const locale = isLocale(rawLocale) ? rawLocale : "it";
  const session = parseSession(request.cookies.get(sessionCookie)?.value);
  if (session) await deleteSession(session.sessionId).catch(() => undefined);
  const response = NextResponse.redirect(new URL(`/${locale}`, request.nextUrl.origin), 303);
  response.cookies.set(sessionCookie, "", { path: "/", httpOnly: true, secure: true, sameSite: "lax", maxAge: 0 });
  return response;
}
