import { NextResponse, type NextRequest } from "next/server";
import { database } from "@/lib/db/client";
import { verifiedMember } from "@/lib/db/member";
import { leaveSharedList, setInSharedList } from "@/lib/db/shared-lists";
import { isMovieId, isSharedListId } from "@/lib/shared-lists";
import { guardChange, sharedErrorResponse } from "../shared-error-response";

// Puts a film into a shared list or takes it out: { movie, present }.
export async function POST(request: NextRequest, { params }: RouteContext<"/api/shared/[id]">) {
  const checked = await guardChange(request);
  if ("response" in checked) return checked.response;
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as { movie?: unknown; present?: unknown } | null;
  if (!isSharedListId(id) || !isMovieId(body?.movie) || typeof body?.present !== "boolean") {
    return NextResponse.json({ error: "request" }, { status: 400 });
  }
  try {
    const member = await verifiedMember(checked.session);
    await setInSharedList(await database(), id, member.accountId, body.movie, body.present);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return sharedErrorResponse(error);
  }
}

// Leaves the list (the last one to leave deletes it).
export async function DELETE(request: NextRequest, { params }: RouteContext<"/api/shared/[id]">) {
  const checked = await guardChange(request);
  if ("response" in checked) return checked.response;
  const { id } = await params;
  if (!isSharedListId(id)) return NextResponse.json({ error: "request" }, { status: 400 });
  try {
    const member = await verifiedMember(checked.session);
    await leaveSharedList(await database(), id, member.accountId);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return sharedErrorResponse(error);
  }
}
