// When a film was seen (ADR-0007), for the yearly Wrapped. Pure and tested: the route only follows the answer.

export type WatchDateChange = "record" | "forget" | null;

/**
 * What a change to the vote means for the watch date. Only a film that had no vote becomes "seen today":
 * changing the vote of a film seen long ago must not move it into this year. Removing the vote forgets it.
 */
export function watchDateChange(previousRating: number | null, action: { action: string }): WatchDateChange {
  if (action.action === "rate") return previousRating === null ? "record" : null;
  if (action.action === "unrate") return "forget";
  return null;
}
