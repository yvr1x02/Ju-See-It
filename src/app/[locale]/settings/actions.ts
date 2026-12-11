"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isLocale } from "@/lib/locales";
import { platformsCookie, preferenceMaxAge, regionCookie, serializePlatforms } from "@/lib/preferences";

async function setCookie(name: string, value: string) {
  (await cookies()).set(name, value, {
    path: "/",
    maxAge: preferenceMaxAge,
    sameSite: "lax",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  });
}

function back(formData: FormData, saved: "region" | "platforms"): never {
  const locale = String(formData.get("locale"));
  redirect(`/${isLocale(locale) ? locale : "it"}/settings?saved=${saved}`);
}

// Server Actions check the Origin themselves (Next.js), and the forms work without JavaScript.
export async function saveRegion(formData: FormData) {
  const region = String(formData.get("region") ?? "");
  if (/^[A-Z]{2}$/.test(region)) {
    await setCookie(regionCookie, region);
    // Platforms differ by country: the old choice would not match.
    await setCookie(platformsCookie, "");
  }
  back(formData, "region");
}

export async function savePlatforms(formData: FormData) {
  const ids = formData.getAll("platform").map(Number);
  await setCookie(platformsCookie, serializePlatforms(ids));
  back(formData, "platforms");
}
