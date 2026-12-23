import { NextResponse, type NextRequest } from "next/server";
import { isLocale } from "@/lib/locales";

// Where the Christmas notification leads: the app, with the Christmas lily again even for who already saw it this
// year (its cookie, src/lib/welcome.ts, is taken away). A notification that promises a surprise must have one.
export function GET(request: NextRequest) {
  const locale = request.nextUrl.searchParams.get("locale") ?? "";
  const response = NextResponse.redirect(new URL(isLocale(locale) ? `/${locale}` : "/", request.url), 303);
  response.cookies.set("christmas", "", { path: "/", maxAge: 0 });
  response.headers.set("Cache-Control", "no-store");
  return response;
}
