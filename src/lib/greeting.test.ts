import { describe, expect, it } from "vitest";
import { dayPart } from "./greeting";

describe("dayPart", () => {
  it.each([
    [5, "morning"],
    [11, "morning"],
    [12, "afternoon"],
    [17, "afternoon"],
    [18, "evening"],
    [23, "evening"],
    [0, "evening"],
    [4, "evening"],
  ])("%i:00 is %s", (hour, expected) => {
    expect(dayPart(hour)).toBe(expected);
  });
});
