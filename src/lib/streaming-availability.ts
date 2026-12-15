import "server-only";
import { region } from "./locales";
import type { StreamingOption } from "./platform-dates";
import { rapidApiStreamingAvailabilityUrl, streamingAvailabilityCache, streamingAvailabilityUrl, type Env } from "./streaming-availability-endpoints";

// The Streaming Availability API (Movie of the Night), only for the dates TMDB doesn't have: when a film
// leaves a platform and when it arrived (ADR-0006). Server only: the key never reaches the browser.
// Fields checked on the API's OpenAPI schema (v4): https://github.com/movieofthenight/streaming-availability-api

export class StreamingAvailabilityError extends Error {
  constructor(readonly status: number) {
    super(`Streaming Availability ha risposto ${status}.`);
    this.name = "StreamingAvailabilityError";
  }
}

type RawOption = {
  service?: { id?: string; name?: string };
  type?: string;
  expiresOn?: number;
  expiresSoon?: boolean;
  availableSince?: number;
};

/** The ways to watch a TMDB film in Italy; none when the API doesn't know the film. */
export async function getItalianStreamingOptions(tmdbId: number, env: Env = process.env): Promise<StreamingOption[]> {
  const key = env.STREAMING_AVAILABILITY_API_KEY?.trim();
  if (!key) return [];
  const base = streamingAvailabilityUrl(env);
  const headers: Record<string, string> =
    base === rapidApiStreamingAvailabilityUrl
      ? { "X-RapidAPI-Key": key, "X-RapidAPI-Host": new URL(base).host }
      : { "X-API-Key": key };
  const country = region.toLowerCase();
  const response = await fetch(`${base}/shows/movie/${tmdbId}?country=${country}`, {
    headers: { ...headers, Accept: "application/json" },
    next: { revalidate: streamingAvailabilityCache },
  });
  if (response.status === 404) return [];
  if (!response.ok) throw new StreamingAvailabilityError(response.status);
  const data = (await response.json()) as { streamingOptions?: Record<string, RawOption[]> };
  return (data.streamingOptions?.[country] ?? []).flatMap((option) =>
    option.service?.id && option.type && typeof option.availableSince === "number"
      ? [
          {
            service: { id: option.service.id, name: option.service.name ?? option.service.id },
            type: option.type,
            expiresOn: typeof option.expiresOn === "number" ? option.expiresOn : undefined,
            expiresSoon: option.expiresSoon === true,
            availableSince: option.availableSince,
          },
        ]
      : [],
  );
}
