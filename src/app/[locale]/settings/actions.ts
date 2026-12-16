"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isLocale } from "@/lib/locales";
import { shareMyPlatforms } from "@/lib/db/together";
import { parsePlatforms, platformsCookie, preferenceMaxAge, serializePlatforms } from "@/lib/preferences";
import { getSession } from "@/lib/session-server";

async function setCookie(name: string, value: string) {
  (await cookies()).set(name, value, {
    path: "/",
    maxAge: preferenceMaxAge,
    sameSite: "lax",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  });
}

function back(formData: FormData, saved: "platforms"): never {
  const locale = String(formData.get("locale"));
  redirect(`/${isLocale(locale) ? locale : "it"}/settings?saved=${saved}`);
}

// Server Actions check the Origin themselves (Next.js), and the form works without JavaScript.
export async function savePlatforms(formData: FormData) {
  const ids = formData.getAll("platform").map(Number);
  const value = serializePlatforms(ids);
  await setCookie(platformsCookie, value);
  // "Stasera insieme" needs everyone's platforms (ADR-0008): a copy in the database, by TMDB account.
  const session = await getSession();
  if (session) await shareMyPlatforms(session, parsePlatforms(value));
  back(formData, "platforms");
}
