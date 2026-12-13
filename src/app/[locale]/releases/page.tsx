import type { Metadata } from "next";
import type { DateTimeFormatOptions } from "next-intl";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { MovieCard, MovieGrid } from "@/components/movie-card";
import { TmdbProblem } from "@/components/tmdb-problem";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/lib/locales";
import { getPreferences } from "@/lib/preferences-server";
import { countByDay, dayOf, parseDay, weekDays, weekLinks, weekStart, type DayRelease } from "@/lib/releases";
import { getSession } from "@/lib/session-server";
import { getListPage } from "@/lib/tmdb/account";
import { getWeekReleases } from "@/lib/tmdb/releases";
import type { MovieSummary } from "@/lib/tmdb/types";

export async function generateMetadata({ params }: PageProps<"/[locale]/releases">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Releases" });
  return { title: t("title") };
}

/** The watchlist's ids (first two pages, as in "Stasera"), for "Solo la mia watchlist". */
async function watchlistIds(locale: Locale): Promise<Set<number> | null> {
  const session = await getSession();
  if (!session) return null;
  const first = await getListPage(session, "watchlist", locale, 1);
  const second = first.totalPages > 1 ? await getListPage(session, "watchlist", locale, 2) : null;
  return new Set([...first.movies, ...(second?.movies ?? [])].map((movie) => movie.id));
}

export default async function ReleasesPage({ params, searchParams }: PageProps<"/[locale]/releases">) {
  const { locale: rawLocale } = await params;
  const locale = rawLocale as Locale;
  setRequestLocale(locale);
  const search = await searchParams;
  const today = dayOf(new Date());
  const day = parseDay(search.day, today);
  const monday = weekStart(day);
  const days = weekDays(monday);
  const { region } = await getPreferences();
  const t = await getTranslations("Releases");
  const format = await getFormatter();
  // Calendar days from TMDB: shown as they are, whatever the time zone.
  const show = (value: string, options: DateTimeFormatOptions) =>
    format.dateTime(new Date(`${value}T00:00:00Z`), { ...options, timeZone: "UTC" });

  let releases: DayRelease<MovieSummary>[];
  let mine: Set<number> | null;
  try {
    [releases, mine] = await Promise.all([getWeekReleases(monday, region, locale), watchlistIds(locale)]);
  } catch (error) {
    return (
      <div className="flex flex-col gap-6">
        <h1 className="font-display text-h1 font-bold">{t("title")}</h1>
        <TmdbProblem error={error} />
      </div>
    );
  }

  const onlyMine = mine !== null && search.mine === "1";
  const shown = onlyMine ? releases.filter((release) => mine!.has(release.movie.id)) : releases;
  const counts = countByDay(shown, days);
  const todays = shown.filter((release) => release.day === day);
  const { previous, next } = weekLinks(day, today);
  const href = (target: { day?: string; mine?: boolean }) => {
    const query = new URLSearchParams({ day: target.day ?? day });
    if (target.mine ?? onlyMine) query.set("mine", "1");
    return `/releases?${query}`;
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-h1 font-bold">{t("title")}</h1>
        <p className="hidden text-ink-muted sm:block">{t("intro")}</p>
      </div>

      <nav aria-label={t("weekNav")} className="flex items-center justify-between gap-2">
        {previous ? (
          <Link href={href({ day: previous })} aria-label={t("previousWeek")} className="flex size-11 items-center justify-center rounded-full border border-border-strong text-ink no-underline hover:bg-raised">
            <span aria-hidden="true">‹</span>
          </Link>
        ) : (
          <span className="size-11" />
        )}
        <p className="text-center font-semibold">
          {t("week", { from: show(days[0], { day: "numeric", month: "short" }), to: show(days[6], { day: "numeric", month: "short" }) })}
        </p>
        {next ? (
          <Link href={href({ day: next })} aria-label={t("nextWeek")} className="flex size-11 items-center justify-center rounded-full border border-border-strong text-ink no-underline hover:bg-raised">
            <span aria-hidden="true">›</span>
          </Link>
        ) : (
          <span className="size-11" />
        )}
      </nav>

      {/* Seven days in a row, each with its count: on a phone they fit the width, nothing to scroll. */}
      <ul className="grid grid-cols-7 gap-1 sm:gap-2">
        {days.map((value) => {
          const count = counts[value];
          const label = t("dayLabel", { date: show(value, { weekday: "long", day: "numeric", month: "long" }), count });
          return (
            <li key={value}>
              <Link
                href={href({ day: value })}
                aria-current={value === day ? "date" : undefined}
                className="flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-control border border-border text-ink no-underline hover:bg-raised aria-[current=date]:border-pistachio aria-[current=date]:bg-raised"
              >
                {/* The full day for screen readers; the short one on screen. */}
                <span className="sr-only">{label}</span>
                <span aria-hidden="true" className="text-[0.6875rem] font-semibold uppercase text-ink-muted">
                  {show(value, { weekday: "short" })}
                </span>
                <span aria-hidden="true" className="text-lg font-bold">
                  {show(value, { day: "numeric" })}
                </span>
                <span aria-hidden="true" className={count ? "text-[0.6875rem] font-semibold text-pistachio" : "text-[0.6875rem] text-ink-muted"}>
                  {count}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>

      {mine !== null ? (
        <p className="flex flex-wrap gap-2">
          <Link
            href={href({ mine: false })}
            aria-current={!onlyMine ? "true" : undefined}
            className="flex min-h-11 items-center rounded-full border border-border px-4 text-small text-ink no-underline aria-[current=true]:border-pistachio aria-[current=true]:bg-raised"
          >
            {t("all")}
          </Link>
          <Link
            href={href({ mine: true })}
            aria-current={onlyMine ? "true" : undefined}
            className="flex min-h-11 items-center rounded-full border border-border px-4 text-small text-ink no-underline aria-[current=true]:border-pistachio aria-[current=true]:bg-raised"
          >
            {t("mine")}
          </Link>
        </p>
      ) : null}

      <section aria-labelledby="day-title" className="flex flex-col gap-4">
        <h2 id="day-title" className="font-display text-h2 font-semibold">
          {show(day, { weekday: "long", day: "numeric", month: "long" })}
        </h2>
        <p role="status" className="text-ink-muted">
          {t("count", { count: todays.length })}
        </p>
        {todays.length ? (
          <MovieGrid>
            {todays.map((release) => (
              <MovieCard key={`${release.movie.id}-${release.kind}`} movie={release.movie} note={t(`kind.${release.kind}`)} />
            ))}
          </MovieGrid>
        ) : null}
      </section>

      <p className="text-small text-ink-muted">{t("limit")}</p>
    </div>
  );
}
