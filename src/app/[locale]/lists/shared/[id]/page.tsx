import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ListStatus } from "@/components/list-status";
import { MovieCard, MovieGrid } from "@/components/movie-card";
import { Pager } from "@/components/pager";
import { InviteLink, LeaveSharedListButton, SharedListRemoveButton } from "@/components/shared-list-controls";
import { SharedListSeen } from "@/components/shared-news";
import { SharedProblem } from "@/components/shared-problem";
import { Link, redirect } from "@/i18n/navigation";
import { database } from "@/lib/db/client";
import { verifiedMember } from "@/lib/db/member";
import { getSharedList, SharedListNotFoundError, type SharedList } from "@/lib/db/shared-lists";
import type { Locale } from "@/lib/locales";
import { getSession } from "@/lib/session-server";
import { isRecentlyAdded, isSharedListId, sharedListPage, sharedListPageSize } from "@/lib/shared-lists";
import { getMovieSummaries } from "@/lib/tmdb/summaries";
import type { MovieSummary } from "@/lib/tmdb/types";

async function load(id: string): Promise<(SharedList & { accountId: number }) | null> {
  const session = await getSession();
  if (!session) return null;
  const { accountId } = await verifiedMember(session);
  return { ...(await getSharedList(await database(), id, accountId)), accountId };
}

export async function generateMetadata({ params }: PageProps<"/[locale]/lists/shared/[id]">): Promise<Metadata> {
  const { locale, id } = await params;
  const t = await getTranslations({ locale, namespace: "Shared" });
  if (!isSharedListId(id)) return { title: t("title") };
  try {
    return { title: (await load(id))?.name ?? t("title") };
  } catch {
    return { title: t("title") };
  }
}

/** The address of the invite page on this site, as the browser reached it. */
async function inviteUrl(locale: Locale, code: string) {
  const list = await headers();
  const host = list.get("x-forwarded-host") ?? list.get("host") ?? "localhost";
  const protocol = list.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${protocol}://${host}/${locale}/join/${code}`;
}

export default async function SharedListPage({ params, searchParams }: PageProps<"/[locale]/lists/shared/[id]">) {
  const { locale: rawLocale, id } = await params;
  const locale = rawLocale as Locale;
  setRequestLocale(locale);
  if (!isSharedListId(id)) notFound();
  const session = await getSession();
  if (!session) redirect({ href: "/list", locale });
  const t = await getTranslations("Shared");
  const lists = await getTranslations("Lists");

  let list: SharedList & { accountId: number };
  let movies: MovieSummary[];
  let paging: { page: number; pages: number };
  try {
    list = (await load(id))!;
    paging = sharedListPage((await searchParams).page, list.movies.length);
    const shown = list.movies.slice((paging.page - 1) * sharedListPageSize, paging.page * sharedListPageSize);
    movies = await getMovieSummaries(
      shown.map((movie) => movie.movieId),
      locale,
    );
  } catch (error) {
    if (error instanceof SharedListNotFoundError) notFound();
    return <SharedProblem error={error} />;
  }
  const added = new Map(list.movies.map((movie) => [movie.movieId, movie]));
  const viewer = { accountId: list.accountId, seenAt: list.seenAt };

  return (
    <div className="flex flex-col gap-6">
      <Link href="/lists/shared" className="self-start text-small">
        ← {t("back")}
      </Link>
      <ListStatus>
        <section aria-labelledby="list-title" className="flex flex-col gap-4">
          <h1 id="list-title" tabIndex={-1} className="font-display text-h1 font-bold outline-none">
            {list.name}
          </h1>
          <p className="text-ink-muted">
            {lists("count", { count: list.movies.length })} · {t("members", { names: list.members.map((member) => member.name).join(", ") })}
          </p>
          {movies.length ? (
            <MovieGrid>
              {movies.map((movie) => {
                const entry = added.get(movie.id);
                const by = entry?.addedBy;
                return (
                  <MovieCard key={movie.id} movie={movie} badge={entry && isRecentlyAdded(entry, viewer) ? t("recent") : undefined}>
                    {by ? <span className="text-small text-ink-muted">{t("addedBy", { name: by })}</span> : null}
                    <SharedListRemoveButton listId={list.id} movieId={movie.id} title={movie.title} />
                  </MovieCard>
                );
              })}
            </MovieGrid>
          ) : (
            <p className="rounded-card border border-border bg-surface p-5">{t("emptyList")}</p>
          )}
          <Pager page={paging.page} total={paging.pages} href={(page) => `/lists/shared/${list.id}${page > 1 ? `?page=${page}` : ""}`} />
        </section>
      </ListStatus>
      <InviteLink listId={list.id} name={list.name} url={await inviteUrl(locale, list.inviteCode)} />
      <LeaveSharedListButton listId={list.id} name={list.name} />
      <SharedListSeen listId={list.id} />
    </div>
  );
}
