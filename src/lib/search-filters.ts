// The filters of the Search page live in the address, so a search can be shared (SPEC, section 2).

export type SearchFilters = {
  q: string;
  director: string;
  actor: string;
  genre: number | null;
  /** A style that is not one of TMDB's genres: found through its keywords. */
  theme: Theme | null;
  decade: number | null;
  platforms: number[];
};

/** "Psicologico" is not a TMDB genre: it goes in the genre menu and searches TMDB's keywords. */
export const themes = ["psychological"] as const;
export type Theme = (typeof themes)[number];
/** The keyword names that make a film psychological, as TMDB writes them. */
export const themeKeywords: Record<Theme, string[]> = {
  psychological: ["psychological thriller", "psychological drama", "psychological horror"],
};

type Params = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim().slice(0, 100) ?? "";
}

export const decades = [2020, 2010, 2000, 1990, 1980, 1970, 1960, 1950] as const;

export function parseSearchFilters(params: Params): SearchFilters {
  const genreParam = first(params.genre);
  const genre = Number(genreParam);
  const decade = Number(first(params.decade));
  const rawPlatforms = params.platform;
  const platforms = (Array.isArray(rawPlatforms) ? rawPlatforms : rawPlatforms ? [rawPlatforms] : [])
    .map(Number)
    .filter((id) => Number.isInteger(id) && id > 0);
  return {
    q: first(params.q),
    director: first(params.director),
    actor: first(params.actor),
    genre: Number.isInteger(genre) && genre > 0 ? genre : null,
    theme: themes.find((theme) => theme === genreParam) ?? null,
    decade: (decades as readonly number[]).includes(decade) ? decade : null,
    platforms: [...new Set(platforms)].slice(0, 10),
  };
}

/** Any filter beyond the plain title search: then the page uses TMDB's discover. */
export function hasDiscoverFilters(filters: SearchFilters): boolean {
  return Boolean(filters.director || filters.actor || filters.genre || filters.theme || filters.decade || filters.platforms.length);
}

export function decadeRange(decade: number): { from: string; to: string } {
  return { from: `${decade}-01-01`, to: `${decade + 9}-12-31` };
}
