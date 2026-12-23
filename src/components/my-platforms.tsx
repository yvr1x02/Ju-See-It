import { cache } from "react";
import { getFormatter, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { database, isDatabaseConfigured } from "@/lib/db/client";
import { verifiedMember } from "@/lib/db/member";
import { getSharedList, getSharedLists } from "@/lib/db/shared-lists";
import { watchlistOnMyPlatforms } from "@/lib/home";
import type { Locale } from "@/lib/locales";
import { yearOf } from "@/lib/movie-facts";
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
import { MovieLink } from "./movie-link";
import { MovieRow } from "./movie-row";
import { Poster } from "./poster";

// "Sulle tue piattaforme" (SPEC, section 1): one compact list for what the user's lists have on their
// platforms. What leaves soon and what just arrived (dates from Streaming Availability, ADR-0006) come first,
// with a badge; then the watchlist's films in one of their subscriptions (TMDB). Any problem leaves it out.

/** Watchlist films checked against TMDB's platforms: one request each (ADR-0003). */
const watchlistCheckLimit = 20;
/** Films checked against Streaming Availability: one request each a day at most (free plan: 100 a day). */
const datesCheckLimit = 30;
/** Films in each of the two sections. */
const sectionLimit = 8;
const digestLimit = 2 * sectionLimit;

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

/** One load per request: the two sections of the Home share it (React's cache, by the same arguments). */
const loadNews = cache(async (session: Session, locale: Locale, region: string, platforms: number[]): Promise<PlatformNews<MovieSummary>[]> => {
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
});

/**
 * Two sections of the Home from the same films (2026-12-15): "Scadenze e novità" at the top, only when some
 * film leaves or arrived, and "Sulle tue piattaforme" below with the others the user can watch, as a row of posters (2026-12-23).
 */
export async function MyPlatforms({
  session,
  locale,
  region,
  platforms,
  part,
}: {
  session: Session;
  locale: Locale;
  region: string;
  platforms: number[];
  part: "news" | "rest";
}) {
  const t = await getTranslations("Home");
  const movieT = await getTranslations("Movie");
  const format = await getFormatter();
  let all: PlatformNews<MovieSummary>[];
  try {
    all = await loadNews(session, locale, region, platforms);
  } catch {
    // The rest of the Home doesn't depend on the list: this section just stays out.
    return null;
  }
  const items = all.filter((item) => (part === "news" ? item.kind !== "available" : item.kind === "available")).slice(0, sectionLimit);
  // The news only when there are some; the rest says so when the user has nothing at all on their platforms.
  if (!items.length && (part === "news" || all.length)) return null;
  const id = part === "news" ? "platform-news-title" : "my-platforms-title";
  const title = part === "news" ? t("platformNewsTitle") : t("myPlatformsTitle");
  // Dates as calendar days: Streaming Availability gives the day at midnight UTC.
  const day = (date: Date) => format.dateTime(date, { day: "numeric", month: "short", timeZone: "UTC" });

  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id={id} className="font-display text-h2 font-semibold">
          {title}
        </h2>
        {part === "rest" && items.length ? (
          <Link href="/list" className="shrink-0 text-small font-semibold text-ink-muted">
            {t("seeAll")}
            <span className="sr-only">: {t("openList")}</span>
          </Link>
        ) : null}
      </div>
      {items.length && part === "rest" ? (
        <MovieRow compact label={title}>
          {items.map((item) => (
            <MovieCard key={item.movie.id} movie={item.movie} compact note={t("onPlatform", { platform: item.platform.name })} />
          ))}
        </MovieRow>
      ) : items.length ? (
        // On the phone a row that scrolls sideways, so the news take one line of the page.
        <ul aria-label={title} className="flex snap-x gap-2.5 max-sm:-mx-5 max-sm:scroll-px-5 max-sm:overflow-x-auto max-sm:px-5 max-sm:pb-1 sm:grid sm:grid-cols-2 lg:grid-cols-4">
          {items.map((item) => {
            const year = yearOf(item.movie.releaseDate);
            return (
              <li key={item.movie.id} className="shrink-0 snap-start max-sm:w-[17rem] max-sm:only:w-full">
                <MovieLink
                  movie={{ id: item.movie.id, title: item.movie.title, posterPath: item.movie.posterPath, releaseDate: item.movie.releaseDate }}
                  className="flex items-center gap-3 rounded-card border border-border bg-surface p-2 pr-3 text-ink no-underline transition-colors hover:bg-raised"
                >
                  <span className="w-14 shrink-0">
                    <Poster path={item.movie.posterPath} size="w185" alt="" />
                  </span>
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="truncate font-semibold">{item.movie.title}</span>
                    <span className="text-small text-ink-muted">{year ?? movieT("noYear")}</span>
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-small">
                      {item.kind === "leaving" ? (
                        <span className="rounded-full bg-amber px-2 font-semibold text-on-accent">
                          {item.date ? t("leavingOn", { date: day(item.date) }) : t("leavingSoon")}
                        </span>
                      ) : item.kind === "new" ? (
                        <span className="rounded-full bg-pistachio px-2 font-semibold text-on-accent">{t("arrivedOn", { date: day(item.date) })}</span>
                      ) : null}
                      <span className="font-semibold text-pistachio">{t("onPlatform", { platform: item.platform.name })}</span>
                    </span>
                  </span>
                </MovieLink>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-ink-muted">
          {t("watchlistNoneOnPlatforms")} <Link href="/list">{t("openList")}</Link>
        </p>
      )}
    </section>
  );
}
