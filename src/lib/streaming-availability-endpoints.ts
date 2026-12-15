// Where the Streaming Availability API lives (ADR-0006). Not server-only: next.config.ts reads it too.

export type Env = Record<string, string | undefined>;

export const officialStreamingAvailabilityUrl = "https://api.movieofthenight.com/v4";
export const rapidApiStreamingAvailabilityUrl = "https://streaming-availability.p.rapidapi.com";

/** The data is the same for everyone: one request per film a day, in the shared cache (free plan: 100 a day). */
export const streamingAvailabilityCache = 24 * 60 * 60;

export function isStreamingAvailabilityConfigured(env: Env = process.env): boolean {
  return Boolean(env.STREAMING_AVAILABILITY_API_KEY?.trim());
}

/** Where the API lives: the official address, RapidAPI's for a key from there, or the fake one of the e2e tests. */
export function streamingAvailabilityUrl(env: Env = process.env): string {
  return env.STREAMING_AVAILABILITY_API_URL?.trim().replace(/\/$/, "") || officialStreamingAvailabilityUrl;
}

/** Stops `next build` and `next start` on Vercel when the address is neither of the real ones. */
export function assertRealStreamingAvailabilityOnVercel(env: Env = process.env): void {
  const url = streamingAvailabilityUrl(env);
  if (env.VERCEL && url !== officialStreamingAvailabilityUrl && url !== rapidApiStreamingAvailabilityUrl) {
    throw new Error(`STREAMING_AVAILABILITY_API_URL su Vercel deve essere vuota, ${officialStreamingAvailabilityUrl} o ${rapidApiStreamingAvailabilityUrl}.`);
  }
}
