// Images come from TMDB's addresses, never from the repository (CLAUDE.md).
// Sizes from TMDB's /3/configuration (images.poster_sizes, profile_sizes, logo_sizes).

const imageBase = "https://image.tmdb.org/t/p";

export type PosterSize = "w185" | "w342" | "w500";
export type ProfileSize = "w185" | "h632";
export type LogoSize = "w92" | "w154";
export type BackdropSize = "w780" | "w1280";

export function tmdbImage(path: string | null | undefined, size: PosterSize | ProfileSize | LogoSize | BackdropSize) {
  return path ? `${imageBase}/${size}${path}` : null;
}
