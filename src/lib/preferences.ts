// The app's own preferences (ADR-0002): country and owned platforms, in plain cookies, also without login.
import { defaultRegion, type Locale } from "./locales";

export const regionCookie = "region";
export const platformsCookie = "platforms";
/** One year, like the language cookie. */
export const preferenceMaxAge = 60 * 60 * 24 * 365;
const maxPlatforms = 30;

export type Preferences = { region: string; platforms: number[] };

export function parseRegion(value: string | undefined, locale: Locale): string {
  return value && /^[A-Z]{2}$/.test(value) ? value : defaultRegion[locale];
}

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
