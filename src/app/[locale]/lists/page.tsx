import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ListTabs } from "@/components/list-tabs";
import { TmdbProblem } from "@/components/tmdb-problem";
import { CreateListForm } from "@/components/user-list-controls";
import { Link, redirect } from "@/i18n/navigation";
import type { Locale } from "@/lib/locales";
import { getSession } from "@/lib/session-server";
import { TmdbUnauthorizedError } from "@/lib/tmdb/client";
import { getUserLists, type UserList } from "@/lib/tmdb/lists";

export async function generateMetadata({ params }: PageProps<"/[locale]/lists">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Lists" });
  return { title: t("title") };
}

// The user's own lists on TMDB: they need the login, so without it "La mia lista" explains and offers it.
export default async function ListsPage({ params }: PageProps<"/[locale]/lists">) {
  const { locale: rawLocale } = await params;
  const locale = rawLocale as Locale;
  setRequestLocale(locale);
  const session = await getSession();
  if (!session) redirect({ href: "/list", locale });
  const t = await getTranslations("Lists");
  const list = await getTranslations("List");

  let lists: UserList[] = [];
  let problem: unknown = null;
  try {
    lists = await getUserLists(session!);
  } catch (error) {
    problem = error;
  }

  return (
    <div className="flex flex-col gap-8">
      <h1 className="font-display text-h1 font-bold">{list("title")}</h1>
      <ListTabs current="lists" />
      <section aria-labelledby="lists-title" className="flex flex-col gap-4">
        <h2 id="lists-title" className="font-display text-h2 font-semibold">
          {t("title")}
        </h2>
        <p className="text-ink-muted">{t("intro")}</p>
        {problem instanceof TmdbUnauthorizedError ? (
          <p role="alert" className="rounded-card border border-rust bg-surface p-4">
            {t("errorLogin")}
          </p>
        ) : problem ? (
          <TmdbProblem error={problem} />
        ) : lists.length ? (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {lists.map((item) => (
              <li key={item.id}>
                <Link
                  href={`/lists/${item.id}`}
                  className="flex min-h-16 flex-col justify-center gap-1 rounded-card border border-border bg-surface px-4 py-3 text-ink no-underline transition-colors hover:bg-raised active:bg-raised"
                >
                  <span className="font-semibold">{item.name}</span>
                  <span className="text-small text-ink-muted">{t("count", { count: item.count })}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-ink-muted">{t("empty")}</p>
        )}
        {problem ? null : <CreateListForm />}
      </section>
    </div>
  );
}
