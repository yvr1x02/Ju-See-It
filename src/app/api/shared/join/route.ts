import { NextResponse, type NextRequest } from "next/server";
import { database } from "@/lib/db/client";
import { verifiedMember } from "@/lib/db/member";
import { joinSharedList } from "@/lib/db/shared-lists";
import { isInviteCode } from "@/lib/shared-lists";
import { guardChange, sharedErrorResponse } from "../shared-error-response";

export type JoinSharedListResult = { id: string };

// Joins a shared list with the code of its invite link.
export async function POST(request: NextRequest) {
  const checked = await guardChange(request);
  if ("response" in checked) return checked.response;
  const body = (await request.json().catch(() => null)) as { code?: unknown } | null;
  const code = typeof body?.code === "string" ? body.code : null;
  if (!isInviteCode(code)) return NextResponse.json({ error: "request" }, { status: 400 });
  try {
    const member = await verifiedMember(checked.session);
    const id = await joinSharedList(await database(), code, member);
    return NextResponse.json<JoinSharedListResult>({ id });
  } catch (error) {
    return sharedErrorResponse(error);
  }
}
