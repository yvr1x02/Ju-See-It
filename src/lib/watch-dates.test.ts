import { describe, expect, it } from "vitest";
import { watchDateChange } from "./watch-dates";

describe("watchDateChange", () => {
  it("records the day only when a film gets its first vote", () => {
    expect(watchDateChange(null, { action: "rate" })).toBe("record");
    expect(watchDateChange(7, { action: "rate" })).toBeNull();
  });

  it("forgets the day when the vote is removed", () => {
    expect(watchDateChange(7, { action: "unrate" })).toBe("forget");
    expect(watchDateChange(null, { action: "unrate" })).toBe("forget");
  });

  it("ignores the other lists", () => {
    expect(watchDateChange(null, { action: "watchlist" })).toBeNull();
    expect(watchDateChange(8, { action: "favorite" })).toBeNull();
  });
});
