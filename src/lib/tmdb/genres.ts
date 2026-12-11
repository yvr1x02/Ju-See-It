import "server-only";
import { tmdbLanguage, type Locale } from "@/lib/locales";
import { cacheFor, tmdbClient } from "./client";

export type Genre = { id: number; name: string };

/** Movie genres in the interface language. The same for everyone: cached for 7 days (ADR-0003). */
export async function getMovieGenres(locale: Locale): Promise<Genre[]> {
  const result = await tmdbClient(cacheFor.sevenDays).GET("/3/genre/movie/list", {
    params: { query: { language: tmdbLanguage[locale] } },
  });
  if (!result.data) throw new Error(`TMDB ha risposto ${result.response.status} ai generi.`);
  return (result.data.genres ?? []).flatMap((genre) =>
    typeof genre.id === "number" && genre.name ? [{ id: genre.id, name: genre.name }] : [],
  );
}
