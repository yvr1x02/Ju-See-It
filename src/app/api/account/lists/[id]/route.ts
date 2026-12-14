import { NextResponse, type NextRequest } from "next/server";
import { isSameOrigin } from "@/lib/session";
import { getSession } from "@/lib/session-server";
import { deleteUserList, setInUserList } from "@/lib/tmdb/lists";
import { tmdbErrorResponse } from "../../tmdb-error-response";

export type ListItemAction = { movie: number; present: boolean };

async function guard(request: NextRequest, params: Promise<{ id: string }>) {
  if (!isSameOrigin(request.headers.get("origin"), request.url)) return { response: NextResponse.json({ error: "origin" }, { status: 403 }) };
  const session = await getSession();
  if (!session) return { response: NextResponse.json({ error: "login" }, { status: 401 }) };
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) return { response: NextResponse.json({ error: "request" }, { status: 400 }) };
  return { session, id };
}

// Puts a film into one of the user's lists, or takes it out.
export async function POST(request: NextRequest, { params }: RouteContext<"/api/account/lists/[id]">) {
  const checked = await guard(request, params);
  if (!checked.session) return checked.response;
  const body = (await request.json().catch(() => null)) as { movie?: unknown; present?: unknown } | null;
  const movie = body?.movie;
  if (typeof movie !== "number" || !Number.isInteger(movie) || movie <= 0 || typeof body?.present !== "boolean") {
    return NextResponse.json({ error: "request" }, { status: 400 });
  }
  try {
    await setInUserList(checked.session, checked.id, movie, body.present);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return tmdbErrorResponse(error);
  }
}

export async function DELETE(request: NextRequest, { params }: RouteContext<"/api/account/lists/[id]">) {
  const checked = await guard(request, params);
  if (!checked.session) return checked.response;
  try {
    await deleteUserList(checked.session, checked.id);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return tmdbErrorResponse(error);
  }
}
