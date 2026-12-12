import { describe, expect, it } from "vitest";
import { parsePlatforms, serializePlatforms } from "./preferences";

describe("parsePlatforms", () => {
  it("reads ids, drops junk and duplicates", () => {
    expect(parsePlatforms("8,119,abc,-3,8,0,337")).toEqual([8, 119, 337]);
  });

  it("is empty without a cookie", () => {
    expect(parsePlatforms(undefined)).toEqual([]);
    expect(parsePlatforms("")).toEqual([]);
  });

  it("round-trips through serializePlatforms", () => {
    expect(serializePlatforms([8, 8, 119])).toBe("8,119");
  });
});
