import type { Metadata } from "next";
import type { DateTimeFormatOptions } from "next-intl";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { MovieCard } from "@/components/movie-card";
import { MovieRow } from "@/components/movie-row";
import { TmdbProblem } from "@/components/tmdb-problem";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/lib/locales";
import { getPreferences } from "@/lib/preferences-server";
import { dayOf, groupByDay, parseDay, weekDays, weekLinks, weekStart, type DayRelease } from "@/lib/releases";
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
  // `week` is any day of the week; `day` is the older name of the same.
  const day = parseDay(search.week ?? search.day, today);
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
  const groups = groupByDay(shown, days);
  const { previous, next } = weekLinks(day, today);
  const href = (target: { week?: string; mine?: boolean }) => {
    const query = new URLSearchParams();
    if (target.week ?? monday !== weekStart(today)) query.set("week", target.week ?? monday);
    if (target.mine ?? onlyMine) query.set("mine", "1");
    const text = query.toString();
    return text ? `/releases?${text}` : "/releases";
  };
  const arrow = "flex size-11 shrink-0 items-center justify-center rounded-full border border-border-strong text-ink no-underline hover:bg-raised";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-h1 font-bold">{t("title")}</h1>
        <p className="hidden text-ink-muted sm:block">{t("intro")}</p>
      </div>

      <nav aria-label={t("weekNav")} className="flex items-center justify-between gap-2">
        {previous ? (
          <Link href={href({ week: previous })} aria-label={t("previousWeek")} className={arrow}>
            <span aria-hidden="true">‹</span>
          </Link>
        ) : (
          <span className="size-11 shrink-0" />
        )}
        <div className="flex flex-col items-center text-center">
          <p className="font-semibold">{t("week", { from: show(days[0], { day: "numeric", month: "short" }), to: show(days[6], { day: "numeric", month: "short" }) })}</p>
          <p role="status" className="text-small text-ink-muted">
            {t("total", { count: shown.length })}
          </p>
        </div>
        {next ? (
          <Link href={href({ week: next })} aria-label={t("nextWeek")} className={arrow}>
            <span aria-hidden="true">›</span>
          </Link>
        ) : (
          <span className="size-11 shrink-0" />
        )}
      </nav>

      {mine !== null ? (
        <p className="flex flex-wrap gap-2">
          <Link href={href({ mine: false })} aria-current={!onlyMine ? "true" : undefined} className="chip">
            {t("all")}
          </Link>
          <Link href={href({ mine: true })} aria-current={onlyMine ? "true" : undefined} className="chip">
            {t("mine")}
          </Link>
        </p>
      ) : null}

      {/* The whole week at once, a day under the other: each day a row of films that scrolls sideways,
          a day without releases one short line. */}
      <div className="flex flex-col gap-1">
        {groups.map(({ day: value, releases: items }) => {
          const title = show(value, { weekday: "long", day: "numeric", month: "long" });
          // A day without releases is one quiet line, so a calm week doesn't fill the screen.
          if (!items.length) {
            return (
              <section key={value} aria-labelledby={`day-${value}`} className="flex flex-wrap items-baseline gap-x-2 py-1.5">
                <h2 id={`day-${value}`} className="text-small font-semibold text-ink-muted first-letter:uppercase">
                  {title}
                </h2>
                {value === today ? <span className="rounded-full bg-pistachio px-2 py-0.5 text-[0.6875rem] font-bold uppercase text-on-accent">{t("today")}</span> : null}
                <span aria-hidden="true" className="text-small text-ink-muted">·</span>
                <span className="text-small text-ink-muted">{t("none")}</span>
              </section>
            );
          }
          return (
            <section key={value} aria-labelledby={`day-${value}`} className="my-3 flex flex-col gap-3 border-y border-border py-4">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h2 id={`day-${value}`} className="font-display text-xl font-semibold first-letter:uppercase">
                  {title}
                </h2>
                {value === today ? <span className="rounded-full bg-pistachio px-2 py-0.5 text-[0.6875rem] font-bold uppercase text-on-accent">{t("today")}</span> : null}
                <span className="text-small text-ink-muted">{t("dayCount", { count: items.length })}</span>
              </div>
              <MovieRow label={title}>
                {items.map((release) => (
                  <MovieCard key={`${release.movie.id}-${release.kind}`} movie={release.movie} note={t(`kind.${release.kind}`)} />
                ))}
              </MovieRow>
            </section>
          );
        })}
      </div>

      <p className="text-small text-ink-muted">{t("limit")}</p>
    </div>
  );
}
