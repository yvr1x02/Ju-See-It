import { getTranslations } from "next-intl/server";
import { after, NextResponse, type NextRequest } from "next/server";
import { database } from "@/lib/db/client";
import { verifiedMember } from "@/lib/db/member";
import { deletePushSubscription, savePushSubscription } from "@/lib/db/push";
import { isLocale } from "@/lib/locales";
import { isPushEndpoint, parsePushSubscription } from "@/lib/push";
import { pushKeys, sendPush } from "@/lib/push-server";
import { getSession } from "@/lib/session-server";
import { guardChange, privateHeaders, sharedErrorResponse } from "../shared/shared-error-response";

export type PushKeyResult = { publicKey: string };

// The public key a browser needs to subscribe (ADR-0009).
export async function GET() {
  if (!(await getSession())) return NextResponse.json({ error: "login" }, { status: 401 });
  try {
    const { publicKey } = await pushKeys();
    return NextResponse.json<PushKeyResult>({ publicKey }, { headers: privateHeaders });
  } catch (error) {
    return sharedErrorResponse(error);
  }
}

// Turns notifications on for this device, then sends the first one: who said yes sees at once that they arrive.
export async function POST(request: NextRequest) {
  const checked = await guardChange(request);
  if ("response" in checked) return checked.response;
  const body = (await request.json().catch(() => null)) as { subscription?: unknown; locale?: unknown } | null;
  const subscription = parsePushSubscription(body?.subscription);
  const locale = typeof body?.locale === "string" && isLocale(body.locale) ? body.locale : null;
  if (!subscription || !locale) return NextResponse.json({ error: "request" }, { status: 400 });
  try {
    const member = await verifiedMember(checked.session);
    const keys = await pushKeys();
    const target = { ...subscription, locale };
    await savePushSubscription(await database(), member.accountId, target);
    after(async () => {
      try {
        const t = await getTranslations({ locale, namespace: "Push" });
        await sendPush(target, { title: t("readyTitle"), body: t("readyBody"), url: `/${locale}`, tag: "ready" }, 60 * 60, keys);
      } catch (error) {
        console.warn("First notification not sent:", (error as { statusCode?: number }).statusCode, (error as { body?: string }).body ?? (error as Error).message);
      }
    });
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    return sharedErrorResponse(error);
  }
}

// Turns them off for this device.
export async function DELETE(request: NextRequest) {
  const checked = await guardChange(request);
  if ("response" in checked) return checked.response;
  const body = (await request.json().catch(() => null)) as { endpoint?: unknown } | null;
  if (!isPushEndpoint(body?.endpoint)) return NextResponse.json({ error: "request" }, { status: 400 });
  try {
    const member = await verifiedMember(checked.session);
    await deletePushSubscription(await database(), body.endpoint, member.accountId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return sharedErrorResponse(error);
  }
}
