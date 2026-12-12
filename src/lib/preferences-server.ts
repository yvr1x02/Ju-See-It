import "server-only";
import { cookies } from "next/headers";
import type { Locale } from "./locales";
import { parsePlatforms, parseRegion, platformsCookie, regionCookie, type Preferences } from "./preferences";

/** Reading cookies makes the page dynamic: only pages that show personal choices call this. */
export async function getPreferences(locale: Locale): Promise<Preferences> {
  const store = await cookies();
  return {
    region: parseRegion(store.get(regionCookie)?.value, locale),
    platforms: parsePlatforms(store.get(platformsCookie)?.value),
  };
}
