import { describe, expect, it } from "vitest";
import { buildDeck, parseRound, platformsFirst, roundOf, swipeChoice, swipeMaxRound } from "./swipe";

const films = (...ids: number[]) => ids.map((id) => ({ id }));

describe("buildDeck", () => {
  it("takes the sources in turns, each film once", () => {
    expect(buildDeck([films(1, 2, 3), films(4, 1), films(5)], new Set()).map((film) => film.id)).toEqual([1, 4, 5, 2, 3]);
  });

  it("leaves out the films the user already has", () => {
    expect(buildDeck([films(1, 2), films(3)], new Set([1, 3])).map((film) => film.id)).toEqual([2]);
  });

  it("is empty without sources", () => {
    expect(buildDeck([], new Set())).toEqual([]);
  });
});

describe("parseRound", () => {
  it("reads the round from the address", () => {
    expect(parseRound("3")).toBe(3);
    expect(parseRound(["2", "4"])).toBe(2);
  });

  it("falls back to the first round", () => {
    expect(parseRound(undefined)).toBe(1);
    expect(parseRound("0")).toBe(1);
    expect(parseRound("1.5")).toBe(1);
    expect(parseRound(String(swipeMaxRound + 1))).toBe(1);
  });
});

describe("roundOf", () => {
  it("cuts the deck in rounds", () => {
    const deck = films(1, 2, 3, 4, 5);
    expect(roundOf(deck, 1, 2)).toEqual({ cards: films(1, 2), hasMore: true });
    expect(roundOf(deck, 3, 2)).toEqual({ cards: films(5), hasMore: false });
    expect(roundOf(deck, 4, 2)).toEqual({ cards: [], hasMore: false });
  });

  it("offers no round past the last", () => {
    expect(roundOf(films(...Array.from({ length: 100 }, (_, index) => index)), swipeMaxRound, 2).hasMore).toBe(false);
  });
});

describe("swipeChoice", () => {
  it("adds far to the right and skips far to the left", () => {
    expect(swipeChoice(130, 360)).toBe("watchlist");
    expect(swipeChoice(-130, 360)).toBe("skip");
  });

  it("puts the card back after a short drag", () => {
    expect(swipeChoice(100, 360)).toBeNull();
    expect(swipeChoice(-60, 180)).toBeNull();
    expect(swipeChoice(0, 360)).toBeNull();
  });
});

describe("platformsFirst", () => {
  it("puts the user's platforms first and keeps the rest in order", () => {
    expect(platformsFirst(films(1, 2, 3, 4), [3]).map((platform) => platform.id)).toEqual([3, 1, 2, 4]);
  });
});
