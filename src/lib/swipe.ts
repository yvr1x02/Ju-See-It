// "Scopri" (swipe): one film at a time, right to "Da vedere", left to skip. The pure part, tested.

import type { Trailer } from "./movie-facts";
import type { MovieSummary } from "./tmdb/types";

/** What a card shows: made on the server (src/lib/tmdb/swipe.ts), sent to the deck in the browser. */
export type SwipeCard = MovieSummary & {
  backdropPath: string | null;
  overview: string;
  runtime: number | null;
  genres: string[];
  trailer: Trailer | null;
  /** Subscription platforms in Italy. */
  platforms: { id: number; name: string; logoPath: string | null }[];
};

/** Films per round: each card costs up to four requests to TMDB, all in the shared cache (ADR-0003). */
export const swipeRoundSize = 12;
/** Rounds offered before starting again: past them the sources have little new to say. */
export const swipeMaxRound = 5;

/**
 * The deck: the sources taken in turns (one film from each, then the next), each film once, without
 * those the user already has. Turns keep a long source (the recommendations) from hiding the others.
 */
export function buildDeck<T extends { id: number }>(sources: T[][], exclude: ReadonlySet<number>): T[] {
  const deck: T[] = [];
  const taken = new Set(exclude);
  const longest = Math.max(0, ...sources.map((source) => source.length));
  for (let index = 0; index < longest; index++) {
    for (const source of sources) {
      const movie = source[index];
      if (!movie || taken.has(movie.id)) continue;
      taken.add(movie.id);
      deck.push(movie);
    }
  }
  return deck;
}

/** The round in the address (`?round=2`): 1 when missing or out of range. */
export function parseRound(value: string | string[] | undefined): number {
  const round = Number(Array.isArray(value) ? value[0] : value);
  return Number.isInteger(round) && round >= 1 && round <= swipeMaxRound ? round : 1;
}

/** The films of one round, and whether another round has films. */
export function roundOf<T>(deck: T[], round: number, size = swipeRoundSize): { cards: T[]; hasMore: boolean } {
  const start = (round - 1) * size;
  return { cards: deck.slice(start, start + size), hasMore: round < swipeMaxRound && deck.length > start + size };
}

export type SwipeChoice = "watchlist" | "skip";

/**
 * What a drag decides when the finger lifts: far enough to the right adds, to the left skips, anything
 * shorter puts the card back. "Far enough" is a third of the card, at least 80 px.
 */
export function swipeChoice(dx: number, width: number): SwipeChoice | null {
  const threshold = Math.max(80, width / 3);
  if (dx >= threshold) return "watchlist";
  if (dx <= -threshold) return "skip";
  return null;
}

/** The user's platforms first, in the order TMDB gives the rest. */
export function platformsFirst<T extends { id: number }>(platforms: T[], mine: readonly number[]): T[] {
  return [...platforms].sort((a, b) => Number(mine.includes(b.id)) - Number(mine.includes(a.id)));
}
