import { getFormatter, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { database, isDatabaseConfigured } from "@/lib/db/client";
import { verifiedMember } from "@/lib/db/member";
import { getSharedList, getSharedLists } from "@/lib/db/shared-lists";
import { watchlistOnMyPlatforms } from "@/lib/home";
import type { Locale } from "@/lib/locales";
import { filmsToCheck, leavingSoon, myPlatformsDigest, newOnMyPlatforms, type Platform, type PlatformNews } from "@/lib/platform-dates";
import type { Session } from "@/lib/session";
import { getItalianStreamingOptions } from "@/lib/streaming-availability";
import { isStreamingAvailabilityConfigured } from "@/lib/streaming-availability-endpoints";
import { getListPage } from "@/lib/tmdb/account";
import { getSubscriptionProviders } from "@/lib/tmdb/movie";
import { getPlatforms } from "@/lib/tmdb/providers";
import { getMovieSummaries } from "@/lib/tmdb/summaries";
import type { MovieSummary } from "@/lib/tmdb/types";
import { MovieCard } from "./movie-card";
import { MovieRow } from "./movie-row";

// "Sulle tue piattaforme" (SPEC, section 1): one row for what the user's lists have on their
// platforms. What leaves soon and what just arrived (dates from Streaming Availability, ADR-0006) come first,
// with a badge; then the watchlist's films in one of their subscriptions (TMDB). Any problem leaves it out.

/** Watchlist films checked against TMDB's platforms: one request each (ADR-0003). */
const watchlistCheckLimit = 20;
/** Films checked against Streaming Availability: one request each a day at most (free plan: 100 a day). */
const datesCheckLimit = 30;
/** Films in the row. */
const digestLimit = 16;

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

async function loadNews(session: Session, locale: Locale, region: string, platforms: number[]): Promise<PlatformNews<MovieSummary>[]> {
  const [watchlistPage, all] = await Promise.all([getListPage(session, "watchlist", locale, 1), getPlatforms(region, locale)]);
  const watchlist = watchlistPage.movies.slice(0, watchlistCheckLimit);
  const mine: Platform[] = all.filter((platform) => platforms.includes(platform.id));

  const providers = await Promise.all(watchlist.map((movie) => getSubscriptionProviders(movie.id, region).catch(() => [])));
  const available = watchlistOnMyPlatforms(watchlist, providers, platforms, watchlist.length);

  if (!isStreamingAvailabilityConfigured()) return myPlatformsDigest<MovieSummary>([], [], available, digestLimit);
  try {
    const ids = filmsToCheck(
      watchlist.map((movie) => movie.id),
      await sharedListFilms(session),
      datesCheckLimit,
    );
    const options = await Promise.all(ids.map((id) => getItalianStreamingOptions(id)));
    const now = new Date();
    const leavingIds = leavingSoon(ids, options, mine, now);
    const arrivedIds = newOnMyPlatforms(ids, options, mine, now);
    // Titles and posters: the watchlist has them; the shared lists' films are asked to TMDB (7-day cache).
    const known = new Map<number, MovieSummary>(watchlist.map((movie) => [movie.id, movie]));
    const missing = [...new Set([...leavingIds, ...arrivedIds].map((entry) => entry.movie))].filter((id) => !known.has(id));
    for (const movie of await getMovieSummaries(missing, locale)) known.set(movie.id, movie);
    const withMovie = <E extends { movie: number }>(entries: E[]) =>
      entries.flatMap((entry) => {
        const movie = known.get(entry.movie);
        return movie ? [{ ...entry, movie }] : [];
      });
    return myPlatformsDigest<MovieSummary>(withMovie(leavingIds), withMovie(arrivedIds), available, digestLimit);
  } catch (error) {
    // In the server's log (Vercel → Logs), so a wrong key or a used-up daily quota can be seen; never the key.
    console.warn("Streaming Availability non disponibile:", error instanceof Error ? error.message : error);
    // Without the dates, what is on the platforms is still useful.
    return myPlatformsDigest<MovieSummary>([], [], available, digestLimit);
  }
}

/**
 * "Sulle tue piattaforme" in the Home: one row of posters (2026-12-23, it was two sections). First what leaves,
 * then what just arrived, each with its date on a label, then the other films the user can watch.
 */
export async function MyPlatforms({ session, locale, region, platforms }: { session: Session; locale: Locale; region: string; platforms: number[] }) {
  const t = await getTranslations("Home");
  const format = await getFormatter();
  let items: PlatformNews<MovieSummary>[];
  try {
    items = await loadNews(session, locale, region, platforms);
  } catch {
    // The rest of the Home doesn't depend on the list: this section just stays out.
    return null;
  }
  // Dates as calendar days: Streaming Availability gives the day at midnight UTC.
  const day = (date: Date) => format.dateTime(date, { day: "numeric", month: "short", timeZone: "UTC" });
  const label = (item: PlatformNews<MovieSummary>) => {
    if (item.kind === "leaving") return { text: item.date ? t("leavingOn", { date: day(item.date) }) : t("leavingSoon"), color: "bg-amber" };
    if (item.kind === "new") return { text: t("arrivedOn", { date: day(item.date) }), color: "bg-pistachio" };
    return null;
  };

  return (
    <section aria-labelledby="my-platforms-title" className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="my-platforms-title" className="font-display text-h2 font-semibold">
          {t("myPlatformsTitle")}
        </h2>
        {items.length ? (
          <Link href="/list" className="shrink-0 text-small font-semibold text-ink-muted">
            {t("seeAll")}
            <span className="sr-only">: {t("openList")}</span>
          </Link>
        ) : null}
      </div>
      {items.length ? (
        <MovieRow compact label={t("myPlatformsTitle")}>
          {items.map((item) => {
            const date = label(item);
            return (
              <MovieCard
                key={item.movie.id}
                movie={item.movie}
                compact
                note={
                  <span className="flex flex-col items-start gap-1">
                    {date ? <span className={`rounded-md px-1 py-0.5 text-[0.6875rem] leading-tight text-on-accent sm:px-1.5 sm:text-small ${date.color}`}>{date.text}</span> : null}
                    <span>{t("onPlatform", { platform: item.platform.name })}</span>
                  </span>
                }
              />
            );
          })}
        </MovieRow>
      ) : (
        <p className="text-ink-muted">
          {t("watchlistNoneOnPlatforms")} <Link href="/list">{t("openList")}</Link>
        </p>
      )}
    </section>
  );
}
