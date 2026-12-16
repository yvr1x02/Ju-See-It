import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { routing } from "./i18n/routing";
import { readResume, resumeTarget } from "./lib/resume";

// Sends addresses without a language to the saved one (cookie), else the browser's, else Italian (ADR-0004).
const intl = createMiddleware(routing);

export default function proxy(request: NextRequest) {
  // Reopening the app goes back to the page you were on (src/lib/resume.ts). Only for a full page load:
  // the router's own requests (rsc, prefetch) never move you elsewhere.
  if (request.method === "GET" && !request.headers.has("rsc") && !request.headers.has("next-router-prefetch")) {
    const started = request.cookies.get("splashed")?.value === "1";
    const target = resumeTarget(request.nextUrl.pathname, started, readResume(request.headers.get("cookie") ?? ""));
    if (target) return NextResponse.redirect(new URL(target, request.url));
  }
  return intl(request);
}

export const config = {
  // Everything but Next.js internals, API routes and files with an extension.
  matcher: "/((?!api|_next|_vercel|.*\\..*).*)",
};
