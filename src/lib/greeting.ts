// The part of the day that picks the Home greeting, from the hour in the browser's time zone (CLAUDE.md).

export type DayPart = "morning" | "afternoon" | "evening";

/** 5:00–11:59 morning, 12:00–17:59 afternoon, the rest evening. */
export function dayPart(hour: number): DayPart {
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 18) return "afternoon";
  return "evening";
}
