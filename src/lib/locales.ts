// The four interface languages (ADR-0004) and what each one means for TMDB.

export const locales = ["it", "en", "pl", "es"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "it";

export function isLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value);
}

/** TMDB `language` parameter for titles, overviews and genre names. */
export const tmdbLanguage: Record<Locale, string> = {
  it: "it-IT",
  en: "en-US",
  pl: "pl-PL",
  es: "es-ES",
};

/** Country for releases, ratings and streaming platforms: Italy for every language (ADR-0004). */
export const region = "IT";

/** Each language's name in that language, for the language switcher. */
export const localeNames: Record<Locale, string> = {
  it: "Italiano",
  en: "English",
  pl: "Polski",
  es: "Español",
};
