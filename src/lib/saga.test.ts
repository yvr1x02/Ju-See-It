import { describe, expect, it } from "vitest";
import { sagaInOrder } from "./saga";

describe("sagaInOrder", () => {
  it("puts the films in release order, the undated ones last", () => {
    const parts = [
      { id: 3, releaseDate: null },
      { id: 2, releaseDate: "2005-05-19" },
      { id: 1, releaseDate: "1977-05-25" },
      { id: 4, releaseDate: null },
    ];
    expect(sagaInOrder(parts).map((part) => part.id)).toEqual([1, 2, 3, 4]);
  });
});
