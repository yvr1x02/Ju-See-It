import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { TmdbError, TmdbNotFoundError, TmdbRateLimitError, TmdbUnauthorizedError, unwrap } = await import("./client");

function result(status: number, data?: unknown, headers: Record<string, string> = {}) {
  return { data, response: new Response(null, { status, headers }) };
}

describe("unwrap", () => {
  it("returns the data of a successful answer", () => {
    expect(unwrap(result(200, { id: 1 }), "il film")).toEqual({ id: 1 });
  });

  it("turns 404 into TmdbNotFoundError", () => {
    expect(() => unwrap(result(404), "il film")).toThrow(TmdbNotFoundError);
  });

  it("turns 401 into TmdbUnauthorizedError: the session is no longer valid", () => {
    expect(() => unwrap(result(401), "la lista")).toThrow(TmdbUnauthorizedError);
  });

  it("turns 429 into TmdbRateLimitError with Retry-After", () => {
    try {
      unwrap(result(429, undefined, { "Retry-After": "7" }), "la ricerca");
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(TmdbRateLimitError);
      expect((error as InstanceType<typeof TmdbRateLimitError>).retryAfter).toBe(7);
    }
  });

  it("leaves retryAfter empty when TMDB does not say how long", () => {
    try {
      unwrap(result(429), "la ricerca");
      expect.unreachable();
    } catch (error) {
      expect((error as InstanceType<typeof TmdbRateLimitError>).retryAfter).toBeNull();
    }
  });

  it("turns any other failure into TmdbError", () => {
    expect(() => unwrap(result(500), "la ricerca")).toThrow(TmdbError);
  });
});
