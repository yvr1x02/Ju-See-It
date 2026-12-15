import { describe, expect, it } from "vitest";
import {
  assertRealStreamingAvailabilityOnVercel,
  isStreamingAvailabilityConfigured,
  officialStreamingAvailabilityUrl,
  rapidApiStreamingAvailabilityUrl,
  streamingAvailabilityUrl,
} from "./streaming-availability-endpoints";

describe("streamingAvailabilityUrl", () => {
  it("is the official address unless set", () => {
    expect(streamingAvailabilityUrl({})).toBe(officialStreamingAvailabilityUrl);
    expect(streamingAvailabilityUrl({ STREAMING_AVAILABILITY_API_URL: `${rapidApiStreamingAvailabilityUrl}/` })).toBe(rapidApiStreamingAvailabilityUrl);
  });
});

describe("isStreamingAvailabilityConfigured", () => {
  it("needs a key", () => {
    expect(isStreamingAvailabilityConfigured({})).toBe(false);
    expect(isStreamingAvailabilityConfigured({ STREAMING_AVAILABILITY_API_KEY: " " })).toBe(false);
    expect(isStreamingAvailabilityConfigured({ STREAMING_AVAILABILITY_API_KEY: "k" })).toBe(true);
  });
});

describe("assertRealStreamingAvailabilityOnVercel", () => {
  it("refuses a fake address on Vercel", () => {
    expect(() => assertRealStreamingAvailabilityOnVercel({ VERCEL: "1", STREAMING_AVAILABILITY_API_URL: "http://localhost:3996" })).toThrow();
  });

  it("accepts the real addresses on Vercel and anything elsewhere", () => {
    expect(() => assertRealStreamingAvailabilityOnVercel({ VERCEL: "1" })).not.toThrow();
    expect(() => assertRealStreamingAvailabilityOnVercel({ VERCEL: "1", STREAMING_AVAILABILITY_API_URL: rapidApiStreamingAvailabilityUrl })).not.toThrow();
    expect(() => assertRealStreamingAvailabilityOnVercel({ STREAMING_AVAILABILITY_API_URL: "http://localhost:3996" })).not.toThrow();
  });
});
