"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isLocale } from "@/lib/locales";
import { platformsCookie, preferenceMaxAge, serializePlatforms } from "@/lib/preferences";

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
  await setCookie(platformsCookie, serializePlatforms(ids));
  back(formData, "platforms");
}
