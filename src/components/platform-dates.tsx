import { getFormatter, getTranslations } from "next-intl/server";
import { database, isDatabaseConfigured } from "@/lib/db/client";
import { verifiedMember } from "@/lib/db/member";
import { getSharedList, getSharedLists } from "@/lib/db/shared-lists";
import type { Locale } from "@/lib/locales";
import { filmsToCheck, leavingSoon, newOnMyPlatforms, type Platform } from "@/lib/platform-dates";
import type { Session } from "@/lib/session";
import { getItalianStreamingOptions } from "@/lib/streaming-availability";
import { getListPage } from "@/lib/tmdb/account";
import { getPlatforms } from "@/lib/tmdb/providers";
import { getMovieSummaries } from "@/lib/tmdb/summaries";
import type { MovieSummary } from "@/lib/tmdb/types";
import { MovieCard } from "./movie-card";
import { MovieRow } from "./movie-row";

// "Scade dalla piattaforma" and "Nuovo sulle tue piattaforme" (ADR-0006): the films of the user's lists that
// leave one of their platforms soon, or just arrived on one. Each row is there only when it has films; any
// problem (Streaming Availability, TMDB, the database) leaves both out, as the rest of the Home doesn't need them.

/** Films checked: one Streaming Availability request each a day at most, against a free plan of 100 a day. */
const checkLimit = 30;

async function sharedListFilms(session: Session): Promise<number[]> {
  if (!isDatabaseConfigured()) return [];
  try {
    const member = await verifiedMember(session);
    const sql = await database();
    const lists = await getSharedLists(sql, member.accountId);
    const contents = await Promise.all(lists.map((list) => getSharedList(sql, list.id, member.accountId)));
    return contents.flatMap((list) => list.movies.map((movie) => movie.movieId));
  } catch {
    // The watchlist alone is still worth checking.
    return [];
  }
}

export async function PlatformDates({ session, locale, region, platforms }: { session: Session; locale: Locale; region: string; platforms: number[] }) {
  const t = await getTranslations("Home");
  const format = await getFormatter();
  let leaving: ReturnType<typeof leavingSoon<MovieSummary>>;
  let arrived: ReturnType<typeof newOnMyPlatforms<MovieSummary>>;
  try {
    const [watchlist, shared, all] = await Promise.all([
      getListPage(session, "watchlist", locale, 1),
      sharedListFilms(session),
      getPlatforms(region, locale),
    ]);
    const mine: Platform[] = all.filter((platform) => platforms.includes(platform.id));
    const ids = filmsToCheck(
      watchlist.movies.map((movie) => movie.id),
      shared,
      checkLimit,
    );
    const options = await Promise.all(ids.map((id) => getItalianStreamingOptions(id)));
    const now = new Date();
    const leavingIds = leavingSoon(ids, options, mine, now);
    const arrivedIds = newOnMyPlatforms(ids, options, mine, now);
    // Titles and posters: the watchlist has them; the shared lists' films are asked to TMDB (7-day cache).
    const known = new Map<number, MovieSummary>(watchlist.movies.map((movie) => [movie.id, movie]));
    const missing = [...new Set([...leavingIds, ...arrivedIds].map((entry) => entry.movie))].filter((id) => !known.has(id));
    for (const movie of await getMovieSummaries(missing, locale)) known.set(movie.id, movie);
    const withMovie = <E extends { movie: number }>(entries: E[]) =>
      entries.flatMap((entry) => {
        const movie = known.get(entry.movie);
        return movie ? [{ ...entry, movie }] : [];
      });
    leaving = withMovie(leavingIds);
    arrived = withMovie(arrivedIds);
  } catch {
    return null;
  }

  // Dates as calendar days: Streaming Availability gives the day at midnight UTC.
  const day = (date: Date) => format.dateTime(date, { day: "numeric", month: "short", timeZone: "UTC" });

  return (
    <>
      {leaving.length ? (
        <section aria-labelledby="leaving-title" className="flex flex-col gap-4">
          <h2 id="leaving-title" className="font-display text-h2 font-semibold">
            {t("leavingTitle")}
          </h2>
          <MovieRow label={t("leavingTitle")}>
            {leaving.map(({ movie, platform, until }) => (
              <MovieCard
                key={movie.id}
                movie={movie}
                note={until ? t("leavingOn", { platform: platform.name, date: day(until) }) : t("leavingSoon", { platform: platform.name })}
              />
            ))}
          </MovieRow>
        </section>
      ) : null}
      {arrived.length ? (
        <section aria-labelledby="arrived-title" className="flex flex-col gap-4">
          <h2 id="arrived-title" className="font-display text-h2 font-semibold">
            {t("arrivedTitle")}
          </h2>
          <MovieRow label={t("arrivedTitle")}>
            {arrived.map(({ movie, platform, since }) => (
              <MovieCard key={movie.id} movie={movie} note={t("arrivedOn", { platform: platform.name, date: day(since) })} />
            ))}
          </MovieRow>
        </section>
      ) : null}
    </>
  );
}
