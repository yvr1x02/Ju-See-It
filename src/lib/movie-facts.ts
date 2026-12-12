// Small facts of the movie page, from TMDB's answers.

type ReleaseDates = { iso_3166_1?: string; release_dates?: { certification?: string; type?: number; release_date?: string }[] }[];

/** Release types of TMDB: 1 premiere, 2 limited theatrical, 3 theatrical, 4 digital, 5 physical, 6 TV. */
export type Release = { kind: "cinema" | "digital"; date: string };

/** The country's age rating (T, VM14, VM18 in Italy), preferring the theatrical release's. */
export function certificationFor(results: ReleaseDates | undefined, region: string): string | null {
  const dates = results?.find((entry) => entry.iso_3166_1 === region)?.release_dates ?? [];
  const rated = dates.filter((date) => date.certification?.trim());
  const theatrical = rated.find((date) => date.type === 3) ?? rated.find((date) => date.type === 2);
  return (theatrical ?? rated[0])?.certification?.trim() ?? null;
}

/** First cinema release (types 2 and 3) and first digital release (type 4) in the country. */
export function releasesFor(results: ReleaseDates | undefined, region: string): Release[] {
  const dates = results?.find((entry) => entry.iso_3166_1 === region)?.release_dates ?? [];
  const first = (types: number[]) =>
    dates
      .filter((date) => types.includes(date.type ?? 0) && date.release_date)
      .map((date) => date.release_date!.slice(0, 10))
      .sort()[0];
  const releases: Release[] = [];
  const cinema = first([2, 3]);
  const digital = first([4]);
  if (cinema) releases.push({ kind: "cinema", date: cinema });
  if (digital) releases.push({ kind: "digital", date: digital });
  return releases;
}

type Video = { site?: string; type?: string; key?: string; official?: boolean; iso_639_1?: string };

/** The YouTube trailer to link: official first, then any trailer, then a teaser. */
export function trailerFor(videos: Video[] | undefined): string | null {
  const youtube = (videos ?? []).filter((video) => video.site === "YouTube" && video.key);
  const pick =
    youtube.find((video) => video.type === "Trailer" && video.official) ??
    youtube.find((video) => video.type === "Trailer") ??
    youtube.find((video) => video.type === "Teaser");
  return pick ? `https://www.youtube.com/watch?v=${pick.key}` : null;
}

/** Year of a "YYYY-MM-DD" date, or null for TMDB's empty dates. */
export function yearOf(date: string | undefined | null): number | null {
  const year = Number(date?.slice(0, 4));
  return Number.isInteger(year) && year > 1800 ? year : null;
}
