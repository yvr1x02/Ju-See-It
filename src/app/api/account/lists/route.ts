import { NextResponse, type NextRequest } from "next/server";
import { isLocale } from "@/lib/locales";
import { listNameMaxLength } from "@/lib/user-lists";
import { isSameOrigin } from "@/lib/session";
import { getSession } from "@/lib/session-server";
import { createUserList, getUserLists, getUserListsWithMovie, type UserList } from "@/lib/tmdb/lists";
import { tmdbErrorResponse } from "../tmdb-error-response";

export type ListsResult = { lists: (UserList & { hasMovie?: boolean })[] };
export type CreateListResult = { list: UserList };

// The user's lists; with ?movie=ID, also whether that film is in each one (movie page).
export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "login" }, { status: 401 });
  const movie = Number(request.nextUrl.searchParams.get("movie"));
  try {
    const lists = Number.isInteger(movie) && movie > 0 ? await getUserListsWithMovie(session, movie) : await getUserLists(session);
    return NextResponse.json<ListsResult>({ lists }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return tmdbErrorResponse(error);
  }
}

// A new list, by name ("Le tue liste").
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request.headers.get("origin"), request.url)) return NextResponse.json({ error: "origin" }, { status: 403 });
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "login" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { name?: unknown; locale?: unknown } | null;
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const locale = typeof body?.locale === "string" && isLocale(body.locale) ? body.locale : "it";
  if (!name || name.length > listNameMaxLength) return NextResponse.json({ error: "request" }, { status: 400 });
  try {
    const id = await createUserList(session, name, locale);
    return NextResponse.json<CreateListResult>({ list: { id, name, count: 0 } }, { status: 201 });
  } catch (error) {
    return tmdbErrorResponse(error);
  }
}
