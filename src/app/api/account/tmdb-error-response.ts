import { NextResponse } from "next/server";
import { TmdbNotFoundError, TmdbRateLimitError, TmdbUnauthorizedError } from "@/lib/tmdb/client";

/** The same answers as the movie actions: the browser shows "login", "rateLimit" or a generic problem. */
export function tmdbErrorResponse(error: unknown) {
  if (error instanceof TmdbUnauthorizedError) return NextResponse.json({ error: "login" }, { status: 401 });
  if (error instanceof TmdbRateLimitError) return NextResponse.json({ error: "rateLimit", retryAfter: error.retryAfter }, { status: 429 });
  if (error instanceof TmdbNotFoundError) return NextResponse.json({ error: "notFound" }, { status: 404 });
  return NextResponse.json({ error: "unavailable" }, { status: 502 });
}
