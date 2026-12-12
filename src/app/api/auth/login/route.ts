import { NextResponse, type NextRequest } from "next/server";
import { isLocale } from "@/lib/locales";
import { safeReturnPath } from "@/lib/session";
import { createRequestToken } from "@/lib/tmdb/account";
import { tmdbAuthUrl } from "@/lib/tmdb/endpoints";

// Login, step 1 and 2 (ADR-0002): a request token, then TMDB's page where the user approves it.
// TMDB sends the user back to /api/auth/callback with the token.
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const rawLocale = params.get("locale") ?? "it";
  const locale = isLocale(rawLocale) ? rawLocale : "it";
  const next = safeReturnPath(params.get("next"), locale);
  try {
    const token = await createRequestToken();
    const callback = new URL("/api/auth/callback", request.nextUrl.origin);
    callback.search = new URLSearchParams({ locale, next }).toString();
    const approve = new URL(`${tmdbAuthUrl()}/${encodeURIComponent(token)}`);
    approve.searchParams.set("redirect_to", callback.toString());
    return NextResponse.redirect(approve, 303);
  } catch {
    return NextResponse.redirect(new URL(`/${locale}/list?login=unavailable`, request.nextUrl.origin), 303);
  }
}
