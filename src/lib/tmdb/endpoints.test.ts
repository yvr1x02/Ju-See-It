import { describe, expect, it } from "vitest";
import { assertRealTmdbOnVercel, realTmdbApiUrl, tmdbApiUrl } from "./endpoints";

describe("tmdbApiUrl", () => {
  it("defaults to the real TMDB", () => {
    expect(tmdbApiUrl({})).toBe(realTmdbApiUrl);
    expect(tmdbApiUrl({ TMDB_API_URL: "  " })).toBe(realTmdbApiUrl);
  });

  it("uses the configured address, for the fake TMDB of the tests", () => {
    expect(tmdbApiUrl({ TMDB_API_URL: "http://localhost:3998" })).toBe("http://localhost:3998");
  });
});

describe("assertRealTmdbOnVercel", () => {
  it("refuses a fake TMDB on Vercel", () => {
    expect(() => assertRealTmdbOnVercel({ VERCEL: "1", TMDB_API_URL: "http://localhost:3998" })).toThrow();
    expect(() => assertRealTmdbOnVercel({ VERCEL: "1", TMDB_AUTH_URL: "http://localhost:3998/authenticate" })).toThrow();
  });

  it("accepts the real TMDB on Vercel and anything locally", () => {
    expect(() => assertRealTmdbOnVercel({ VERCEL: "1" })).not.toThrow();
    expect(() => assertRealTmdbOnVercel({ TMDB_API_URL: "http://localhost:3998" })).not.toThrow();
  });
});
