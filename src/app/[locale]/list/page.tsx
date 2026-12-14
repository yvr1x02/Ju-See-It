import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ListRemoveButton } from "@/components/list-remove-button";
import { ListStatus } from "@/components/list-status";
import { ListTabs } from "@/components/list-tabs";
import { MovieCard, MovieGrid } from "@/components/movie-card";
import { TmdbProblem } from "@/components/tmdb-problem";
import { Link } from "@/i18n/navigation";
import { inRatingBucket, parseListQuery, type ListQuery, type ListTab } from "@/lib/list";
import type { Locale } from "@/lib/locales";
import type { Session } from "@/lib/session";
import { getSession } from "@/lib/session-server";
import { getAllRated, getDemoList, getListPage, ratedPageLimit, type DemoList, type ListMovie } from "@/lib/tmdb/account";
import { TmdbUnauthorizedError } from "@/lib/tmdb/client";

export async function generateMetadata({ params }: PageProps<"/[locale]/list">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "List" });
  return { title: t("title") };
}

const loginNotices = ["denied", "failed", "unavailable"] as const;

function loginHref(locale: string, next: string) {
  return `/api/auth/login?${new URLSearchParams({ locale, next })}`;
}

export default async function ListPage({ params, searchParams }: PageProps<"/[locale]/list">) {
  const { locale: rawLocale } = await params;
  const locale = rawLocale as Locale;
  setRequestLocale(locale);
  const search = await searchParams;
  const query = parseListQuery(search);
  const notice = loginNotices.find((value) => value === search.login);
  const session = await getSession();
  const t = await getTranslations("List");

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-display text-h1 font-bold">{t("title")}</h1>
        {session ? (
          <Link
            href="/stats"
            className="btn btn-outline px-4 text-small"
          >
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M5 20V11M12 20V5M19 20v-6" />
            </svg>
            {t("statsCta")}
          </Link>
        ) : null}
      </div>
      {notice ? (
        <p role="alert" className="rounded-card border border-rust bg-surface p-4">
          {t(`login.${notice}`)}
        </p>
      ) : null}
      {session ? <UserList session={session} query={query} locale={locale} /> : <Demo locale={locale} />}
    </div>
  );
}

async function Demo({ locale }: { locale: Locale }) {
  const t = await getTranslations("List");
  let demo: DemoList | null = null;
  let problem: unknown = null;
  try {
    demo = await getDemoList(locale);
  } catch (error) {
    problem = error;
  }
  const content = problem ? (
    <TmdbProblem error={problem} />
  ) : demo ? (
    <section aria-labelledby="list-title" className="flex flex-col gap-4">
      <h2 id="list-title" className="font-display text-h2 font-semibold">
        {t("demoTitle", { name: demo.name })}
      </h2>
      <MovieGrid>
        {demo.movies.map((movie) => (
          <MovieCard key={movie.id} movie={movie} />
        ))}
      </MovieGrid>
    </section>
  ) : (
    <p className="text-ink-muted">{t("demoMissing")}</p>
  );
  return (
    <>
      <div className="flex flex-col gap-3 rounded-card border border-pistachio bg-surface p-5">
        <p className="font-semibold">{t("demoNotice")}</p>
        <p className="text-ink-muted">{t("loginWhy")}</p>
        <a href={loginHref(locale, `/${locale}/list`)} className="btn btn-primary self-start">
          {t("loginCta")}
        </a>
      </div>
      {content}
    </>
  );
}

type Loaded = { movies: ListMovie[]; page: number; totalPages: number; totalResults: number; truncated: boolean };

async function load(session: Session, query: ListQuery, locale: Locale): Promise<Loaded> {
  if (query.tab === "rated" && query.rating !== null) {
    const { movies, truncated } = await getAllRated(session, locale);
    const bucket = movies.filter((movie) => movie.rating !== null && inRatingBucket(movie.rating, query.rating!));
    return { movies: bucket, page: 1, totalPages: 1, totalResults: bucket.length, truncated };
  }
  return { ...(await getListPage(session, query.tab, locale, query.page)), truncated: false };
}

async function UserList({ session, query, locale }: { session: Session; query: ListQuery; locale: Locale }) {
  const t = await getTranslations("List");
  const href = (next: Partial<ListQuery>) => {
    const merged = { ...query, ...next };
    const params = new URLSearchParams({ tab: merged.tab });
    if (merged.tab === "rated" && merged.rating !== null) params.set("rating", String(merged.rating));
    if (merged.page > 1) params.set("page", String(merged.page));
    return `/list?${params}`;
  };

  let loaded: Loaded;
  try {
    loaded = await load(session, query, locale);
  } catch (error) {
    if (error instanceof TmdbUnauthorizedError) {
      return (
        <p role="alert" className="rounded-card border border-rust bg-surface p-4">
          {t.rich("sessionExpired", { link: (chunks) => <a href={loginHref(locale, `/${locale}/list`)}>{chunks}</a> })}
        </p>
      );
    }
    return <TmdbProblem error={error} />;
  }

  return (
    <ListStatus>
      <ListTabs current={query.tab} />

      {query.tab === "rated" ? <RatingFilter query={query} href={href} /> : null}

      <section aria-labelledby="list-title" className="flex flex-col gap-4">
        <h2 id="list-title" tabIndex={-1} className="font-display text-h2 font-semibold outline-none">
          {query.rating !== null ? t("ratedBucket", { from: query.rating, to: query.rating + 0.5 }) : t(`tab.${query.tab}`)}
        </h2>
        <p className="text-ink-muted">{t("count", { count: loaded.totalResults })}</p>
        {loaded.truncated ? <p className="text-small text-ink-muted">{t("truncated", { count: ratedPageLimit * 20 })}</p> : null}
        {loaded.movies.length ? (
          <MovieGrid>
            {loaded.movies.map((movie) => (
              <MovieCard
                key={movie.id}
                movie={movie}
                note={movie.rating !== null && query.tab !== "watchlist" ? t("yourRating", { value: movie.rating }) : undefined}
              >
                <ListRemoveButton movieId={movie.id} title={movie.title} tab={query.tab} />
              </MovieCard>
            ))}
          </MovieGrid>
        ) : (
          <EmptyList tab={query.tab} filtered={query.rating !== null} />
        )}
        {loaded.totalPages > 1 ? (
          // The page number on top, then two buttons of the same size: the missing one stays as a dimmed
          // placeholder, so "Successiva" never jumps to the left on the first page.
          <nav aria-label={t("pagesLabel")} className="flex flex-col items-center gap-3 border-t border-border pt-6">
            <p className="text-small font-semibold text-ink-muted">{t("pageOf", { page: loaded.page, total: loaded.totalPages })}</p>
            <div className="grid w-full max-w-md grid-cols-2 gap-2">
              {loaded.page > 1 ? (
                <Link href={href({ page: loaded.page - 1 })} aria-label={t("previous")} className="btn btn-outline">
                  <Chevron direction="left" />
                  {t("previousShort")}
                </Link>
              ) : (
                <span aria-hidden="true" className="btn btn-outline cursor-default opacity-40 hover:bg-transparent">
                  <Chevron direction="left" />
                  {t("previousShort")}
                </span>
              )}
              {loaded.page < loaded.totalPages ? (
                <Link href={href({ page: loaded.page + 1 })} aria-label={t("next")} className="btn btn-outline">
                  {t("nextShort")}
                  <Chevron direction="right" />
                </Link>
              ) : (
                <span aria-hidden="true" className="btn btn-outline cursor-default opacity-40 hover:bg-transparent">
                  {t("nextShort")}
                  <Chevron direction="right" />
                </span>
              )}
            </div>
          </nav>
        ) : null}
      </section>
    </ListStatus>
  );
}

async function RatingFilter({ query, href }: { query: ListQuery; href: (next: Partial<ListQuery>) => string }) {
  const t = await getTranslations("List");
  const options: (number | null)[] = [null, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1];
  return (
    <nav aria-label={t("ratingFilter")} className="flex flex-wrap items-center gap-2 text-small">
      <span className="text-ink-muted">{t("ratingFilter")}</span>
      {options.map((rating) => (
        <Link
          key={rating ?? "all"}
          href={href({ rating, page: 1 })}
          aria-current={rating === query.rating ? "page" : undefined}
          className={`flex min-h-11 min-w-11 items-center justify-center rounded-full px-3 font-semibold no-underline ${
            rating === query.rating ? "bg-amber text-on-accent" : "border border-border text-ink hover:bg-raised"
          }`}
        >
          {rating === null ? t("allRatings") : rating}
        </Link>
      ))}
    </nav>
  );
}

async function EmptyList({ tab, filtered }: { tab: ListTab; filtered: boolean }) {
  const t = await getTranslations("List");
  return (
    <div className="flex flex-col gap-2 rounded-card border border-border bg-surface p-5">
      <p>{filtered ? t("emptyBucket") : t(`empty.${tab}`)}</p>
      <p className="text-ink-muted">
        <Link href="/search">{t("goSearch")}</Link>
      </p>
    </div>
  );
}

function Chevron({ direction }: { direction: "left" | "right" }) {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={direction === "left" ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"} />
    </svg>
  );
}
