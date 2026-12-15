import { NextResponse, type NextRequest } from "next/server";
import { database } from "@/lib/db/client";
import { verifiedMember } from "@/lib/db/member";
import { renewSharedListInvite } from "@/lib/db/shared-lists";
import { isSharedListId } from "@/lib/shared-lists";
import { guardChange, sharedErrorResponse } from "../../shared-error-response";

export type RenewInviteResult = { code: string };

// A new invite link: the old one stops working.
export async function POST(request: NextRequest, { params }: RouteContext<"/api/shared/[id]/invite">) {
  const checked = await guardChange(request);
  if ("response" in checked) return checked.response;
  const { id } = await params;
  if (!isSharedListId(id)) return NextResponse.json({ error: "request" }, { status: 400 });
  try {
    const member = await verifiedMember(checked.session);
    const code = await renewSharedListInvite(await database(), id, member.accountId);
    return NextResponse.json<RenewInviteResult>({ code });
  } catch (error) {
    return sharedErrorResponse(error);
  }
}
