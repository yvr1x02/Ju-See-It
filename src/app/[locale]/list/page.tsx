import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ListEdit, ListEditButton } from "@/components/list-edit";
import { ListRemoveButton } from "@/components/list-remove-button";
import { EmptyState } from "@/components/empty-state";
import { ListStatus } from "@/components/list-status";
import { ListTabs } from "@/components/list-tabs";
import { MovieCard, MovieGrid } from "@/components/movie-card";
import { Pager } from "@/components/pager";
import { TmdbProblem } from "@/components/tmdb-problem";
import { Link } from "@/i18n/navigation";
import { inRatingBucket, listTabs, parseListQuery, type ListQuery, type ListTab } from "@/lib/list";
import type { Locale } from "@/lib/locales";
import type { Session } from "@/lib/session";
import { getSession } from "@/lib/session-server";
import { getAllRated, getDemoList, getListPage, type DemoList, type ListMovie } from "@/lib/tmdb/account";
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
    <div className="flex flex-col gap-4 max-sm:-mt-4 sm:gap-8">
      {/* On the phone the title and the statistics are in the header (site-header.tsx). */}
      <div className="flex flex-wrap items-end justify-between gap-3 max-sm:contents">
        <h1 className="font-display text-h1 font-bold max-sm:sr-only">{t("title")}</h1>
        {session ? (
          <Link
            href="/stats"
            className="btn btn-outline px-4 text-small max-sm:hidden"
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
      <MovieGrid compact>
        {demo.movies.map((movie) => (
          <MovieCard key={movie.id} movie={movie} compact />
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
  return { ...(await getListPage(session, query.tab, locale, query.page, query.sort)), truncated: false };
}

async function UserList({ session, query, locale }: { session: Session; query: ListQuery; locale: Locale }) {
  const t = await getTranslations("List");
  const href = (next: Partial<ListQuery>) => {
    const merged = { ...query, ...next };
    const params = new URLSearchParams({ tab: merged.tab });
    if (merged.tab === "rated" && merged.rating !== null) params.set("rating", String(merged.rating));
    if (merged.sort === "oldest") params.set("sort", merged.sort);
    if (merged.page > 1) params.set("page", String(merged.page));
    return `/list?${params}`;
  };

  let loaded: Loaded;
  // How many films in each list, for the tabs: a count that fails is just not shown.
  let counts: Partial<Record<ListTab, number>>;
  try {
    const count = async (tab: ListTab) => {
      if (tab === query.tab && query.rating === null) return null;
      return getListPage(session, tab, locale).then((page) => page.totalResults).catch(() => null);
    };
    const [page, ...totals] = await Promise.all([load(session, query, locale), ...listTabs.map(count)]);
    loaded = page;
    counts = Object.fromEntries(
      listTabs.flatMap((tab, index) => {
        const total = tab === query.tab && query.rating === null ? page.totalResults : totals[index];
        return total === null ? [] : [[tab, total]];
      }),
    );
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
      <ListEdit>
      <ListTabs current={query.tab} counts={counts} />

      {query.tab === "rated" ? <RatingFilter query={query} href={href} /> : null}

      <section aria-labelledby="list-title" className="flex flex-col gap-4">
        {/* On the phone the chosen tab already says the list and how many films it has. */}
        <h2 id="list-title" tabIndex={-1} className={`font-display text-h2 font-semibold outline-none ${query.rating === null ? "max-sm:sr-only" : ""}`}>
          {query.rating !== null ? t("ratedBucket", { from: query.rating, to: query.rating + 0.5 }) : t(`tab.${query.tab}`)}
        </h2>
        <p className={`text-ink-muted ${query.rating === null ? "max-sm:sr-only" : ""}`}>{t("count", { count: loaded.totalResults })}</p>
        {loaded.movies.length ? (
          <div className="-my-2 flex items-center justify-between gap-3">
            {query.rating === null ? (
              <Link href={href({ sort: query.sort === "newest" ? "oldest" : "newest", page: 1 })} className="flex min-h-11 items-center gap-1.5 text-small font-semibold text-ink no-underline hover:underline">
                {t(`sort.${query.sort}`)}
                <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M8 4v16M4 16l4 4 4-4M16 20V4M12 8l4-4 4 4" />
                </svg>
              </Link>
            ) : (
              <span />
            )}
            <ListEditButton />
          </div>
        ) : null}
        {loaded.movies.length ? (
          <MovieGrid compact>
            {loaded.movies.map((movie) => (
              <MovieCard
                key={movie.id}
                movie={movie}
                compact
                note={movie.rating !== null && query.tab !== "watchlist" ? t("yourRating", { value: movie.rating }) : undefined}
              >
                <ListRemoveButton movieId={movie.id} title={movie.title} tab={query.tab} />
              </MovieCard>
            ))}
          </MovieGrid>
        ) : (
          <EmptyList tab={query.tab} filtered={query.rating !== null} />
        )}
        <Pager page={loaded.page} total={loaded.totalPages} href={(page) => href({ page })} />
      </section>
      </ListEdit>
    </ListStatus>
  );
}

async function RatingFilter({ query, href }: { query: ListQuery; href: (next: Partial<ListQuery>) => string }) {
  const t = await getTranslations("List");
  const options: (number | null)[] = [null, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1];
  return (
    <nav aria-label={t("ratingFilter")} className="flex items-center gap-2 text-small max-sm:-mx-5 max-sm:overflow-x-auto max-sm:px-5 max-sm:[scrollbar-width:none] sm:flex-wrap">
      <span className="text-ink-muted">{t("ratingFilter")}</span>
      {options.map((rating) => (
        <Link
          key={rating ?? "all"}
          href={href({ rating, page: 1 })}
          aria-current={rating === query.rating ? "page" : undefined}
          className={`flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full px-3 font-semibold no-underline ${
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
    <EmptyState title={filtered ? t("emptyBucket") : t(`empty.${tab}`)}>
      <Link href="/search" className="btn btn-primary">
        {t("goSearch")}
      </Link>
    </EmptyState>
  );
}
