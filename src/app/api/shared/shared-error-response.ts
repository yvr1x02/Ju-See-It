import { NextResponse, type NextRequest } from "next/server";
import { DatabaseNotConfiguredError } from "@/lib/db/client";
import { SharedListLimitError, SharedListNotFoundError } from "@/lib/db/shared-lists";
import { isSameOrigin, type Session } from "@/lib/session";
import { getSession } from "@/lib/session-server";
import { tmdbErrorResponse } from "../account/tmdb-error-response";

export type SharedErrorBody = { error: "login" | "rateLimit" | "notFound" | "unavailable" | "notConfigured" | "limit" | "origin" | "request"; kind?: string };

/** The answers the browser knows: TMDB's ones, plus "not found", "limit" and "no database". */
export function sharedErrorResponse(error: unknown) {
  if (error instanceof SharedListNotFoundError) return NextResponse.json<SharedErrorBody>({ error: "notFound" }, { status: 404 });
  if (error instanceof SharedListLimitError) return NextResponse.json<SharedErrorBody>({ error: "limit", kind: error.kind }, { status: 409 });
  if (error instanceof DatabaseNotConfiguredError) return NextResponse.json<SharedErrorBody>({ error: "notConfigured" }, { status: 503 });
  if (!(error instanceof Error) || !error.name.startsWith("Tmdb")) console.error("Shared lists:", error instanceof Error ? error.message : error);
  return tmdbErrorResponse(error);
}

/** Changes come only from this site's pages and with a login (ADR-0002). */
export async function guardChange(request: NextRequest): Promise<{ session: Session } | { response: NextResponse }> {
  if (!isSameOrigin(request.headers.get("origin"), request.url)) return { response: NextResponse.json({ error: "origin" }, { status: 403 }) };
  const session = await getSession();
  if (!session) return { response: NextResponse.json({ error: "login" }, { status: 401 }) };
  return { session };
}

export const privateHeaders = { "Cache-Control": "private, no-store" };
