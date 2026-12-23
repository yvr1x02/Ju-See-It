// "Cosa guardo stasera?" and "A caso" (SPEC, section 9). Pure and tested: the page fetches, these decide.
import { themeKeywords, themes, type Theme } from "./search-filters";
import { isSharedListId } from "./shared-lists";

export const timeChoices = ["90", "120", "150", "long"] as const;
export type TimeChoice = (typeof timeChoices)[number];

/**
 * Where the films come from: all well-known films (with the list's), only the list, or "Stasera insieme":
 * only a shared list, on the platforms everyone in it has (suggestions too).
 */
export const drawSources = ["all", "list", "together"] as const;
export type DrawSource = (typeof drawSources)[number];

export type TonightQuery = {
  time: TimeChoice;
  genres: number[];
  /** "Psicologico", chosen among the genres: matched through TMDB's keywords. */
  theme: Theme | null;
  mine: boolean;
  round: number;
  seed: number | null;
  source: DrawSource;
  /** The films drawn so far, oldest first: a new draw leaves them out while it has anything else. */
  seen: number[];
  /** With "Stasera insieme", the shared list chosen (the first one when null). */
  shared: string | null;
};

type Params = Record<string, string | string[] | undefined>;
const all = (value: string | string[] | undefined) => (Array.isArray(value) ? value : value === undefined ? [] : [value]);
const first = (value: string | string[] | undefined) => all(value)[0];

/** "Solo sulle mie piattaforme" is on by default when the user has chosen platforms (SPEC). */
export function parseTonightQuery(params: Params, hasPlatforms: boolean): TonightQuery {
  const time = timeChoices.find((choice) => choice === first(params.time)) ?? "120";
  const genres = [...new Set(all(params.genre).map(Number).filter((id) => Number.isInteger(id) && id > 0))].slice(0, 10);
  // The form sends a hidden "0" before the checkbox's "1": the last value wins.
  const mineParam = all(params.mine).at(-1);
  const round = Number(first(params.round));
  const seed = Number(first(params.seed));
  // "seen" is a comma-separated list; old links carry "skip", the film drawn last.
  const seen = [...new Set([...all(params.skip), ...all(params.seen)].flatMap((value) => value.split(",")).map(Number))]
    .filter((id) => Number.isInteger(id) && id > 0)
    .slice(-seenLimit);
  return {
    time,
    genres,
    theme: themes.find((theme) => all(params.genre).includes(theme)) ?? null,
    mine: hasPlatforms && (mineParam === undefined ? true : mineParam === "1"),
    round: Number.isInteger(round) && round >= 0 && round < 50 ? round : 0,
    seed: Number.isInteger(seed) && seed > 0 && seed < 2 ** 31 ? seed : null,
    source: drawSources.find((source) => source === first(params.source)) ?? "all",
    seen,
    shared: isSharedListId(first(params.shared)) ? first(params.shared)! : null,
  };
}

/** How many drawn films the address remembers: enough for an evening, short enough for a link. */
export const seenLimit = 40;

/** The history after a draw: the drawn film moves to the end, the oldest fall off. */
export function addSeen(seen: number[], id: number): number[] {
  return [...seen.filter((other) => other !== id), id].slice(-seenLimit);
}

/** A new draw for "Un film a caso" and "Un altro". */
export function newSeed(): number {
  return 1 + Math.floor(Math.random() * (2 ** 31 - 2));
}

/**
 * The platforms for "Stasera insieme": the ones everyone has. Whoever hasn't chosen any yet (or isn't known)
 * doesn't count, so one person's platforms still work until the other saves theirs.
 */
export function commonPlatforms(mine: number[], others: (number[] | undefined)[]): number[] {
  const known = [mine, ...others].filter((platforms): platforms is number[] => Boolean(platforms?.length));
  if (!known.length) return [];
  const [base, ...rest] = known;
  return [...new Set(base)].filter((id) => rest.every((platforms) => platforms.includes(id)));
}

export function maxMinutes(time: TimeChoice): number | null {
  return time === "long" ? null : Number(time);
}

/** A film fits when its runtime is known and within the time; "serata intera" takes anything. */
export function fitsTime(runtime: number | null, time: TimeChoice): boolean {
  const max = maxMinutes(time);
  if (max === null) return true;
  return runtime !== null && runtime > 0 && runtime <= max;
}

export type Offer = { id: number; name: string };
export type Candidate = {
  id: number;
  runtime: number | null;
  genreIds: number[];
  /** TMDB keyword names, lowercase. */
  keywords: string[];
  subscription: Offer[];
  cheap: (Offer & { kind: "free" | "rent" })[];
  /** Position in the watchlist: 0 is the film added last. */
  order: number;
};

export type Reason = { kind: "mine"; platform: Offer } | { kind: "cheap"; offer: Offer & { kind: "free" | "rent" } } | { kind: "oldest" };
export type Suggestion<C extends Candidate> = { candidate: C; reason: Reason };

function onMine<C extends Candidate>(candidate: C, platforms: number[]): Offer | null {
  return candidate.subscription.find((offer) => platforms.includes(offer.id)) ?? null;
}

/**
 * The film's main genre is one of the chosen ones: TMDB lists a film's genres main first, and a drama
 * with a touch of horror is not a horror film (user's request, 2026-12-14).
 */
export function hasMainGenre(genreIds: number[], genres: number[]): boolean {
  return genreIds.length > 0 && genres.includes(genreIds[0]);
}

/** No genre chosen: any. Otherwise a main genre among the chosen ones, or the theme's keywords (any of them is enough). */
function matchesGenres(candidate: Candidate, query: TonightQuery): boolean {
  if (!query.genres.length && !query.theme) return true;
  if (hasMainGenre(candidate.genreIds, query.genres)) return true;
  return query.theme !== null && candidate.keywords.some((keyword) => themeKeywords[query.theme!].includes(keyword));
}

/** The films that fit the time and the genres (any of them), and the user's platforms when asked. */
export function eligible<C extends Candidate>(candidates: C[], query: TonightQuery, platforms: number[]): C[] {
  return candidates.filter(
    (candidate) =>
      fitsTime(candidate.runtime, query.time) &&
      matchesGenres(candidate, query) &&
      (!query.mine || onMine(candidate, platforms) !== null),
  );
}

/**
 * Up to three films, each with its reason (SPEC): on your platforms, free or to rent, in the watchlist
 * the longest. `round` moves to the next film of each kind ("Altre proposte").
 */
export function suggest<C extends Candidate>(candidates: C[], query: TonightQuery, platforms: number[]): Suggestion<C>[] {
  const pool = eligible(candidates, query, platforms);
  const used = new Set<number>();
  const take = <T>(list: T[], id: (item: T) => number): T | null => {
    const fresh = list.filter((item) => !used.has(id(item)));
    const item = fresh[query.round] ?? null;
    if (item) used.add(id(item));
    return item;
  };
  const result: Suggestion<C>[] = [];

  const mine = take(pool.filter((candidate) => onMine(candidate, platforms)), (candidate) => candidate.id);
  if (mine) result.push({ candidate: mine, reason: { kind: "mine", platform: onMine(mine, platforms)! } });

  const cheap = take(pool.filter((candidate) => candidate.cheap.length), (candidate) => candidate.id);
  if (cheap) result.push({ candidate: cheap, reason: { kind: "cheap", offer: cheap.cheap.find((offer) => offer.kind === "free") ?? cheap.cheap[0] } });

  const oldest = take([...pool].sort((a, b) => b.order - a.order), (candidate) => candidate.id);
  if (oldest) result.push({ candidate: oldest, reason: { kind: "oldest" } });

  return result;
}

/** Mulberry32: the same seed always draws the same film, so a link to a draw shows the same film again. */
export function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function pickRandom<T>(items: T[], seed: number): T | null {
  if (!items.length) return null;
  return items[Math.floor(seeded(seed)() * items.length)];
}

/** TMDB pages a draw may come from: 5 pages of 20 well-known films, one per draw, chosen by the seed. */
export const randomPages = 5;
export function randomPage(seed: number): number {
  return 1 + (seed % randomPages);
}

export type DrawEntry<M> = { movie: M; inList: boolean };

/**
 * The films a draw picks from: the list's films and TMDB's, without duplicates, and without the films
 * already drawn. When every film has been drawn, the ones drawn longest ago come back first, and never
 * the film drawn last when there is anything else.
 */
export function drawPool<M extends { id: number }>(list: M[], tmdb: M[], drawn: number[]): DrawEntry<M>[] {
  const seen = new Set<number>();
  const pool: DrawEntry<M>[] = [];
  for (const [movies, inList] of [[list, true], [tmdb, false]] as const) {
    for (const movie of movies) {
      if (seen.has(movie.id)) continue;
      seen.add(movie.id);
      pool.push({ movie, inList });
    }
  }
  // Leave out the most recent draws, as many as possible while something is left.
  let fresh = pool;
  for (const id of [...drawn].reverse()) {
    const next = fresh.filter((entry) => entry.movie.id !== id);
    if (!next.length) break;
    fresh = next;
  }
  return fresh;
}

/** Up to six suggestions, two of each kind, each film once: `round` moves on by two films of each kind. */
export function suggestTwice<C extends Candidate>(candidates: C[], query: TonightQuery, platforms: number[]): Suggestion<C>[] {
  const both = [0, 1].flatMap((step) => suggest(candidates, { ...query, round: query.round * 2 + step }, platforms));
  return both.filter((suggestion, index) => both.findIndex((other) => other.candidate.id === suggestion.candidate.id) === index);
}
