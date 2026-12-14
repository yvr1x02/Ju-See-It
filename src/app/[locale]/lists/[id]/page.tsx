import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ListStatus } from "@/components/list-status";
import { MovieCard, MovieGrid } from "@/components/movie-card";
import { TmdbProblem } from "@/components/tmdb-problem";
import { DeleteUserListButton, UserListRemoveButton } from "@/components/user-list-controls";
import { Link, redirect } from "@/i18n/navigation";
import type { Locale } from "@/lib/locales";
import { getSession } from "@/lib/session-server";
import { TmdbNotFoundError, TmdbUnauthorizedError } from "@/lib/tmdb/client";
import { getUserList, type UserListDetails } from "@/lib/tmdb/lists";

function listId(raw: string) {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) notFound();
  return id;
}

export async function generateMetadata({ params }: PageProps<"/[locale]/lists/[id]">): Promise<Metadata> {
  const { locale, id } = await params;
  const session = await getSession();
  const t = await getTranslations({ locale, namespace: "Lists" });
  if (!session) return { title: t("title") };
  try {
    return { title: (await getUserList(session, listId(id), locale as Locale)).name };
  } catch {
    return { title: t("title") };
  }
}

export default async function UserListPage({ params }: PageProps<"/[locale]/lists/[id]">) {
  const { locale: rawLocale, id: rawId } = await params;
  const locale = rawLocale as Locale;
  setRequestLocale(locale);
  const id = listId(rawId);
  const session = await getSession();
  if (!session) redirect({ href: "/list", locale });
  const t = await getTranslations("Lists");

  let list: UserListDetails;
  try {
    list = await getUserList(session!, id, locale);
  } catch (error) {
    if (error instanceof TmdbNotFoundError) notFound();
    if (error instanceof TmdbUnauthorizedError) {
      return (
        <p role="alert" className="rounded-card border border-rust bg-surface p-4">
          {t("errorLogin")}
        </p>
      );
    }
    return <TmdbProblem error={error} />;
  }

  return (
    <div className="flex flex-col gap-6">
      <Link href="/lists" className="self-start text-small">
        ← {t("back")}
      </Link>
      <ListStatus>
        <section aria-labelledby="list-title" className="flex flex-col gap-4">
          <h1 id="list-title" tabIndex={-1} className="font-display text-h1 font-bold outline-none">
            {list.name}
          </h1>
          {list.description ? <p className="text-ink-muted">{list.description}</p> : null}
          <p className="text-ink-muted">{t("count", { count: list.movies.length })}</p>
          {list.movies.length ? (
            <MovieGrid>
              {list.movies.map((movie) => (
                <MovieCard key={movie.id} movie={movie}>
                  <UserListRemoveButton listId={list.id} movieId={movie.id} title={movie.title} />
                </MovieCard>
              ))}
            </MovieGrid>
          ) : (
            <p className="rounded-card border border-border bg-surface p-5">{t("emptyList")}</p>
          )}
        </section>
      </ListStatus>
      <DeleteUserListButton listId={list.id} name={list.name} />
    </div>
  );
}
