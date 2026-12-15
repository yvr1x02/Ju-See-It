import { NextResponse, type NextRequest } from "next/server";
import { database } from "@/lib/db/client";
import { verifiedMember } from "@/lib/db/member";
import { createSharedList, getSharedLists, type SharedListSummary } from "@/lib/db/shared-lists";
import { cleanListName } from "@/lib/shared-lists";
import { getSession } from "@/lib/session-server";
import { guardChange, privateHeaders, sharedErrorResponse } from "./shared-error-response";

export type SharedListsResult = { lists: SharedListSummary[] };
export type CreateSharedListResult = { id: string };

// The shared lists the user is in; with ?movie=ID, whether that film is in each one (movie page).
export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "login" }, { status: 401 });
  const movie = Number(request.nextUrl.searchParams.get("movie"));
  try {
    const member = await verifiedMember(session);
    const lists = await getSharedLists(await database(), member.accountId, Number.isInteger(movie) && movie > 0 ? movie : undefined);
    return NextResponse.json<SharedListsResult>({ lists }, { headers: privateHeaders });
  } catch (error) {
    return sharedErrorResponse(error);
  }
}

// A new shared list, with the user in it.
export async function POST(request: NextRequest) {
  const checked = await guardChange(request);
  if ("response" in checked) return checked.response;
  const body = (await request.json().catch(() => null)) as { name?: unknown } | null;
  const name = cleanListName(body?.name);
  if (!name) return NextResponse.json({ error: "request" }, { status: 400 });
  try {
    const member = await verifiedMember(checked.session);
    const id = await createSharedList(await database(), member, name);
    return NextResponse.json<CreateSharedListResult>({ id }, { status: 201 });
  } catch (error) {
    return sharedErrorResponse(error);
  }
}
