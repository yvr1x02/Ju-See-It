import { NextResponse, type NextRequest } from "next/server";
import { database } from "@/lib/db/client";
import { verifiedMember } from "@/lib/db/member";
import { markSharedListSeen } from "@/lib/db/shared-lists";
import { isSharedListId } from "@/lib/shared-lists";
import { guardChange, sharedErrorResponse } from "../../shared-error-response";

// The list was opened: what the others added so far is no longer news (the dot in the menu goes away).
// A POST from the page, not a write while rendering it, so a prefetch doesn't count as a visit.
export async function POST(request: NextRequest, { params }: RouteContext<"/api/shared/[id]/seen">) {
  const checked = await guardChange(request);
  if ("response" in checked) return checked.response;
  const { id } = await params;
  if (!isSharedListId(id)) return NextResponse.json({ error: "request" }, { status: 400 });
  try {
    const member = await verifiedMember(checked.session);
    await markSharedListSeen(await database(), id, member.accountId);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return sharedErrorResponse(error);
  }
}
