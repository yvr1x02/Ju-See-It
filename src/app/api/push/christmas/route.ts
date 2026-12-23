import { getTranslations } from "next-intl/server";
import { NextResponse, type NextRequest } from "next/server";
import { database } from "@/lib/db/client";
import { christmasWindow } from "@/lib/push";
import { sendChristmas } from "@/lib/push-christmas";
import { pushKeys, sendPush } from "@/lib/push-server";

export const dynamic = "force-dynamic";

// Called by Vercel's cron (vercel.json) three times on 24 December, the later ones only to catch up.
// CRON_SECRET is optional: outside the Christmas window nothing leaves, and each device gets it once a year,
// so calling this from outside can't do anything the cron wouldn't.
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "login" }, { status: 401 });
  const christmas = christmasWindow(new Date());
  if (!christmas) return NextResponse.json({ sent: 0, failed: 0 });
  try {
    const keys = await pushKeys();
    const result = await sendChristmas(await database(), christmas.year, async (target) => {
      const t = await getTranslations({ locale: target.locale, namespace: "Push" });
      const message = { title: t("christmasTitle"), body: t("christmasBody"), url: `/api/push/open?locale=${target.locale}`, tag: "christmas", badge: 1 };
      await sendPush(target, message, christmas.ttl, keys);
    });
    return NextResponse.json(result);
  } catch (error) {
    console.error("Christmas notification:", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }
}
