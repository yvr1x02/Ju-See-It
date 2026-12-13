import "server-only";
import { cookies } from "next/headers";
import { region } from "./locales";
import { parsePlatforms, platformsCookie, type Preferences } from "./preferences";

/** Reading cookies makes the page dynamic: only pages that show personal choices call this. */
export async function getPreferences(): Promise<Preferences> {
  const store = await cookies();
  return { region, platforms: parsePlatforms(store.get(platformsCookie)?.value) };
}
