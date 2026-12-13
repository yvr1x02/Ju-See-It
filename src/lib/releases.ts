// "Uscite in Italia" (SPEC, section 7): a week at a time, a day at a time. Pure and tested.
// Dates are TMDB's calendar days (YYYY-MM-DD): they compare as strings and never shift with time zones.

/** How far ahead the page goes: this week and the next 12. */
export const weeksAhead = 12;

export type ReleaseKind = "cinema" | "digital";
export type CountryReleases = { iso_3166_1?: string; release_dates?: { type?: number; release_date?: string }[] }[];

function shift(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Today as a calendar day. The server's UTC day: at most a few hours off the visitor's. */
export function dayOf(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** The Monday of the day's week (weeks start on Monday in Italy). */
export function weekStart(day: string): string {
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay(); // 0 Sunday … 6 Saturday
  return shift(day, -((weekday + 6) % 7));
}

/** The seven days of the week that starts on `monday`. */
export function weekDays(monday: string): string[] {
  return Array.from({ length: 7 }, (_, index) => shift(monday, index));
}

/**
 * The day in the address, if it is a real day from this week to `weeksAhead` weeks on; otherwise today.
 * Past weeks are not offered: the page is about what is coming.
 */
export function parseDay(value: string | string[] | undefined, today: string): string {
  const day = Array.isArray(value) ? value[0] : value;
  if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(Date.parse(`${day}T00:00:00Z`)) || dayOf(new Date(`${day}T00:00:00Z`)) !== day) return today;
  const first = weekStart(today);
  const last = shift(first, weeksAhead * 7 + 6);
  return day >= first && day <= last ? day : today;
}

/** The weeks before and after, as their Monday, or null past the ends. */
export function weekLinks(day: string, today: string): { previous: string | null; next: string | null } {
  const monday = weekStart(day);
  const first = weekStart(today);
  const last = shift(first, weeksAhead * 7);
  return {
    previous: monday > first ? shift(monday, -7) : null,
    next: monday < last ? shift(monday, 7) : null,
  };
}

/**
 * The film's releases in the country within the days given: cinema (types 2 and 3) and digital (type 4),
 * at most one of each, on their first day in that span.
 */
export function releasesIn(results: CountryReleases | undefined, region: string, from: string, to: string): { kind: ReleaseKind; day: string }[] {
  const dates = results?.find((entry) => entry.iso_3166_1 === region)?.release_dates ?? [];
  const firstOf = (types: number[]) =>
    dates
      .filter((entry) => types.includes(entry.type ?? 0) && entry.release_date)
      .map((entry) => entry.release_date!.slice(0, 10))
      .filter((day) => day >= from && day <= to)
      .sort()[0];
  const found: { kind: ReleaseKind; day: string }[] = [];
  const cinema = firstOf([2, 3]);
  const digital = firstOf([4]);
  if (cinema) found.push({ kind: "cinema", day: cinema });
  if (digital) found.push({ kind: "digital", day: digital });
  return found;
}

export type DayRelease<M> = { movie: M; kind: ReleaseKind; day: string };

/** The week day by day, with every day present (an empty list for a day without releases), cinema first. */
export function groupByDay<M>(releases: DayRelease<M>[], days: string[]): { day: string; releases: DayRelease<M>[] }[] {
  return days.map((day) => ({
    day,
    releases: releases.filter((release) => release.day === day).sort((a, b) => (a.kind === b.kind ? 0 : a.kind === "cinema" ? -1 : 1)),
  }));
}
