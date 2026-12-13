// The app's own preferences (ADR-0002): owned platforms, in a plain cookie, also without login.
// The country is fixed to Italy (ADR-0004), so it is not a preference.

export const platformsCookie = "platforms";
/** One year, like the language cookie. */
export const preferenceMaxAge = 60 * 60 * 24 * 365;
const maxPlatforms = 30;

export type Preferences = { region: string; platforms: number[] };

export function parsePlatforms(value: string | undefined): number[] {
  if (!value) return [];
  const ids = value
    .split(",")
    .map((part) => Number(part))
    .filter((id) => Number.isInteger(id) && id > 0);
  return [...new Set(ids)].slice(0, maxPlatforms);
}

export function serializePlatforms(ids: number[]): string {
  return parsePlatforms(ids.join(",")).join(",");
}
