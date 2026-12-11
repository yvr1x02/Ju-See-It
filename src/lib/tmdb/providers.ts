import "server-only";
import { tmdbLanguage, type Locale } from "@/lib/locales";
import { cacheFor, tmdbClient, unwrap } from "./client";

export type PlatformOption = { id: number; name: string; logoPath: string | null };
export type CountryOption = { code: string; name: string };

/** The streaming platforms of a country, in TMDB's order for that country (7 days, ADR-0003). */
export async function getPlatforms(region: string, locale: Locale): Promise<PlatformOption[]> {
  const data = unwrap(
    await tmdbClient(cacheFor.sevenDays).GET("/3/watch/providers/movie", {
      params: { query: { language: tmdbLanguage[locale], watch_region: region } },
    }),
    "le piattaforme del paese",
  );
  return (data.results ?? [])
    .flatMap((provider) => {
      if (typeof provider.provider_id !== "number" || !provider.provider_name) return [];
      const priorities = provider.display_priorities as Record<string, number> | undefined;
      const priority = priorities?.[region] ?? provider.display_priority ?? 1000;
      return [{ id: provider.provider_id, name: provider.provider_name, logoPath: provider.logo_path ?? null, priority }];
    })
    .sort((a, b) => a.priority - b.priority || a.name.localeCompare(b.name))
    .map(({ id, name, logoPath }) => ({ id, name, logoPath }));
}

/** Countries with platform data, with names in the interface language. */
export async function getCountries(locale: Locale): Promise<CountryOption[]> {
  const data = unwrap(
    await tmdbClient(cacheFor.sevenDays).GET("/3/watch/providers/regions", {
      params: { query: { language: tmdbLanguage[locale] } },
    }),
    "i paesi",
  );
  return (data.results ?? [])
    .flatMap((country) =>
      country.iso_3166_1 ? [{ code: country.iso_3166_1, name: country.native_name || country.english_name || country.iso_3166_1 }] : [],
    )
    .sort((a, b) => a.name.localeCompare(b.name, locale));
}
