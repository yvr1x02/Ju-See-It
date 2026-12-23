import type { Metadata } from "next";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { TmdbProblem } from "@/components/tmdb-problem";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/lib/locales";
import { getPreferences } from "@/lib/preferences-server";
import type { Session } from "@/lib/session";
import { getSession } from "@/lib/session-server";
import { hoursAndMinutes } from "@/lib/stats";
import { TmdbUnauthorizedError } from "@/lib/tmdb/client";
import { getUserStats, type UserStats } from "@/lib/tmdb/stats";

export async function generateMetadata({ params }: PageProps<"/[locale]/stats">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Stats" });
  return { title: t("title") };
}

function loginHref(locale: string) {
  return `/api/auth/login?${new URLSearchParams({ locale, next: `/${locale}/stats` })}`;
}

export default async function StatsPage({ params }: PageProps<"/[locale]/stats">) {
  const { locale: rawLocale } = await params;
  const locale = rawLocale as Locale;
  setRequestLocale(locale);
  const session = await getSession();
  const t = await getTranslations("Stats");

  return (
    <div className="flex flex-col gap-8 max-sm:-mt-4">
      <h1 className="font-display text-h1 font-bold max-sm:sr-only">{t("title")}</h1>
      {session ? (
        // The first visit reads every seen film from TMDB: the page shows at once, the numbers when ready.
        <Suspense
          fallback={
            <p role="status" className="rounded-card border border-border bg-surface p-5 text-ink-muted">
              {t("loading")}
            </p>
          }
        >
          <UserStatsView session={session} locale={locale} />
        </Suspense>
      ) : (
        <div className="flex flex-col gap-3 rounded-card border border-pistachio bg-surface p-5">
          <p className="font-semibold">{t("loginNotice")}</p>
          <a href={loginHref(locale)} className="btn btn-primary self-start">
            {t("loginCta")}
          </a>
        </div>
      )}
    </div>
  );
}

async function UserStatsView({ session, locale }: { session: Session; locale: Locale }) {
  const t = await getTranslations("Stats");
  const format = await getFormatter();
  const { region, platforms } = await getPreferences();
  let data: UserStats;
  try {
    data = await getUserStats(session, locale, region, platforms);
  } catch (error) {
    if (error instanceof TmdbUnauthorizedError) {
      return (
        <p role="alert" className="rounded-card border border-rust bg-surface p-4">
          {t.rich("sessionExpired", { link: (chunks) => <a href={loginHref(locale)}>{chunks}</a> })}
        </p>
      );
    }
    return <TmdbProblem error={error} />;
  }
  const { stats } = data;
  const time = hoursAndMinutes(stats.minutes);
  const maxRating = Math.max(1, ...stats.ratings.map((item) => item.count));
  const maxDecade = Math.max(1, ...stats.decades.map((item) => item.count));
  const maxGenre = Math.max(1, ...stats.genres.map((item) => item.count));
  const maxPlatform = Math.max(1, ...data.byPlatform.map((item) => item.count));

  const numbers = [
    { label: t("seen"), value: format.number(stats.seen) },
    { label: t("hours"), value: t("hoursValue", { hours: time.hours, minutes: time.minutes }) },
    { label: t("average"), value: stats.averageRating === null ? "–" : format.number(stats.averageRating, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) },
    { label: t("watchlist"), value: format.number(data.watchlist) },
    { label: t("favorites"), value: format.number(data.favorites) },
  ];

  return (
    <div className="flex flex-col gap-8 sm:gap-10">
      {/* One panel: the films and the hours large, the other three in a row below (2026-12-23). */}
      <dl className="grid max-w-3xl grid-cols-6 gap-x-3 gap-y-4 rounded-card border border-border bg-surface p-4 sm:p-6">
        {numbers.map((item, index) => (
          <div key={item.label} className={`flex flex-col-reverse justify-end gap-0.5 ${index === 0 ? "col-span-2" : index === 1 ? "col-span-4" : "col-span-2 -mx-1.5 border-t border-border px-1.5 pt-4"}`}>
            <dt className="text-small text-ink-muted">{item.label}</dt>
            <dd className={`font-display font-bold whitespace-nowrap ${index < 2 ? "text-[clamp(1.25rem,7.4vw,3rem)] leading-tight" : "text-h2"} ${item.label === t("average") ? "text-amber" : ""}`}>{item.value}</dd>
          </div>
        ))}
      </dl>

      {stats.seen === 0 ? (
        <p className="text-ink-muted">
          {t.rich("noneSeen", { link: (chunks) => <Link href="/search">{chunks}</Link> })}
        </p>
      ) : (
        <>
          <Section id="ratings" title={t("ratings")}>
            {/* A histogram, 1 to 10 from left to right: each column opens the films with that vote. */}
            <ul className="grid h-36 grid-cols-10 items-end gap-1.5 sm:gap-3">
              {stats.ratings.map((item) => (
                <li key={item.bucket} className="h-full">
                  <Link
                    href={`/list?tab=rated&rating=${item.bucket}`}
                    className="group flex h-full flex-col items-center justify-end gap-1 rounded-control text-ink no-underline"
                  >
                    <span className="sr-only">{t("ratingLink", { bucket: item.bucket, count: item.count })}</span>
                    <span aria-hidden="true" className="text-[0.75rem] font-semibold text-ink-muted">
                      {item.count || ""}
                    </span>
                    <Column value={item.count} max={maxRating} />
                    <span aria-hidden="true" className="text-small font-semibold">
                      {item.bucket}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Section>

          <div className="grid gap-10 lg:grid-cols-2">
            <Section id="genres" title={t("genres")}>
              <Ranking items={stats.genres.map((genre) => ({ key: genre.id, label: genre.name, count: genre.count, href: `/search?genre=${genre.id}` }))} max={maxGenre} films={(count) => t("films", { count })} />
            </Section>
            <Section id="decades" title={t("decades")}>
              {/* Columns along time, oldest first. */}
              <ol className="flex h-44 items-end gap-2 overflow-x-auto pb-1">
                {[...stats.decades]
                  .sort((a, b) => a.decade - b.decade)
                  .map((item) => (
                    <li key={item.decade} className="flex h-full max-w-20 min-w-11 flex-1 flex-col items-center justify-end gap-1">
                      <span className="sr-only">
                        {t("decade", { decade: item.decade })}: {t("films", { count: item.count })}
                      </span>
                      <span aria-hidden="true" className="text-[0.75rem] font-semibold text-ink-muted">
                        {item.count}
                      </span>
                      <Column value={item.count} max={maxDecade} />
                      <span aria-hidden="true" className="text-[0.75rem] font-semibold whitespace-nowrap">
                        {`'${String(item.decade).slice(2)}`}
                      </span>
                    </li>
                  ))}
              </ol>
            </Section>
            <Section id="directors" title={t("directors")}>
              <People people={stats.directors} films={(count) => t("films", { count })} />
            </Section>
            <Section id="actors" title={t("actors")}>
              <People people={stats.actors} films={(count) => t("films", { count })} />
            </Section>
          </div>
        </>
      )}

      <Section id="platforms" title={t("platforms")}>
        {data.byPlatform.length ? (
          <Ranking
            items={data.byPlatform.map((platform) => ({ key: platform.id, label: platform.mine ? t("yours", { name: platform.name }) : platform.name, count: platform.count, yours: platform.mine }))}
            max={maxPlatform}
            films={(count) => t("films", { count })}
          />
        ) : (
          <p className="text-ink-muted">{t("noPlatforms")}</p>
        )}
      </Section>
    </div>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`${id}-title`} className="flex flex-col gap-4">
      <h2 id={`${id}-title`} className="font-display text-h2 font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}

/** A bar for the eye only: the number next to it says the same. Pistachio only for what is yours (DESIGN);
    the rest in the logo's gradient, wine to rust. */
function Bar({ value, max, yours = false }: { value: number; max: number; yours?: boolean }) {
  return (
    <span aria-hidden="true" className="block h-2.5 overflow-hidden rounded-full bg-raised">
      <span
        className={`block h-full rounded-full ${yours ? "bg-pistachio" : "bg-gradient-to-r from-wine to-rust"}`}
        style={{ width: `${(value / max) * 100}%` }}
      />
    </span>
  );
}

/** A column of a histogram, for the eye only: the hidden text and the number above say the same. */
function Column({ value, max }: { value: number; max: number }) {
  return (
    <span aria-hidden="true" className="flex w-full grow items-end overflow-hidden border-b-2 border-raised">
      <span
        className="block w-full rounded-t-md bg-gradient-to-t from-wine to-rust transition-[filter] group-hover:brightness-125"
        style={{ height: value ? `max(0.375rem, ${(value / max) * 100}%)` : "0" }}
      />
    </span>
  );
}

type RankItem = { key: number; label: string; count: number; href?: string; yours?: boolean };

function Ranking({ items, max, films }: { items: RankItem[]; max: number; films: (count: number) => string }) {
  return (
    <ol className="flex flex-col gap-3">
      {items.map((item) => (
        <li key={item.key} className="grid grid-cols-[8.5rem_minmax(0,1fr)_auto] items-center gap-3 text-small">
          {item.href ? (
            <Link href={item.href} className="text-ink no-underline hover:underline">
              {item.label}
            </Link>
          ) : (
            <span>{item.label}</span>
          )}
          <Bar value={item.count} max={max} yours={item.yours} />
          <span className="min-w-12 text-right text-ink-muted">{films(item.count)}</span>
        </li>
      ))}
    </ol>
  );
}

function People({ people, films }: { people: { id: number; name: string; count: number }[]; films: (count: number) => string }) {
  return (
    <ol className="flex flex-col divide-y divide-border">
      {people.map((person, index) => (
        <li key={person.id} className="flex items-center gap-3 py-2">
          <span aria-hidden="true" className="w-6 font-display text-lg font-bold text-pistachio">
            {index + 1}
          </span>
          <Link href={`/person/${person.id}`} className="grow">
            {person.name}
          </Link>
          <span className="shrink-0 text-small text-ink-muted">{films(person.count)}</span>
        </li>
      ))}
    </ol>
  );
}
