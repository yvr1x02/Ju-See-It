import type { MovieSummary } from "./tmdb/types";

/**
 * The films of a saga in the order they came out; films without a date (announced, not out yet) go last,
 * in TMDB's order.
 */
export function sagaInOrder<T extends Pick<MovieSummary, "releaseDate">>(parts: T[]): T[] {
  return parts
    .map((part, index) => ({ part, index }))
    .sort((a, b) => {
      const da = a.part.releaseDate;
      const db = b.part.releaseDate;
      if (da && db) return da < db ? -1 : da > db ? 1 : a.index - b.index;
      if (da) return -1;
      if (db) return 1;
      return a.index - b.index;
    })
    .map(({ part }) => part);
}
