import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ListTabs } from "@/components/list-tabs";
import { CreateSharedListForm } from "@/components/shared-list-controls";
import { SharedProblem } from "@/components/shared-problem";
import { Link, redirect } from "@/i18n/navigation";
import { database } from "@/lib/db/client";
import { verifiedMember } from "@/lib/db/member";
import { getSharedLists, type SharedListSummary } from "@/lib/db/shared-lists";
import type { Locale } from "@/lib/locales";
import { getSession } from "@/lib/session-server";

export async function generateMetadata({ params }: PageProps<"/[locale]/lists/shared">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Shared" });
  return { title: t("title") };
}

// The shared lists the user is in (ADR-0005), with the form for a new one.
export default async function SharedListsPage({ params }: PageProps<"/[locale]/lists/shared">) {
  const { locale: rawLocale } = await params;
  const locale = rawLocale as Locale;
  setRequestLocale(locale);
  const session = await getSession();
  if (!session) redirect({ href: "/list", locale });
  const t = await getTranslations("Shared");
  const list = await getTranslations("List");
  const lists = await getTranslations("Lists");

  let shared: SharedListSummary[] = [];
  let problem: unknown = null;
  try {
    const member = await verifiedMember(session!);
    shared = await getSharedLists(await database(), member.accountId);
  } catch (error) {
    problem = error;
  }

  return (
    <div className="flex flex-col gap-8">
      <h1 className="font-display text-h1 font-bold">{list("title")}</h1>
      <ListTabs current="shared" />
      <section aria-labelledby="shared-title" className="flex flex-col gap-4">
        <h2 id="shared-title" className="font-display text-h2 font-semibold">
          {t("title")}
        </h2>
        <p className="text-ink-muted">{t("intro")}</p>
        {problem ? (
          <SharedProblem error={problem} />
        ) : shared.length ? (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {shared.map((item) => (
              <li key={item.id}>
                <Link
                  href={`/lists/shared/${item.id}`}
                  className="flex min-h-16 flex-col justify-center gap-1 rounded-card border border-border bg-surface px-4 py-3 text-ink no-underline transition-colors hover:bg-raised active:bg-raised"
                >
                  <span className="flex items-center gap-2 font-semibold">
                    {item.name}
                    {item.news ? (
                      // What the others added since the last visit (request of 2026-12-16).
                      <span className="flex items-center gap-1.5 rounded-full bg-fuchsia/15 px-2 text-small font-semibold text-fuchsia">
                        <span aria-hidden="true" className="size-2 rounded-full bg-fuchsia" />
                        {t("newCount", { count: item.news })}
                      </span>
                    ) : null}
                  </span>
                  <span className="text-small text-ink-muted">
                    {lists("count", { count: item.count })} · {item.others.length ? t("with", { names: item.others.join(", ") }) : t("alone")}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-ink-muted">{t("empty")}</p>
        )}
        {problem ? null : <CreateSharedListForm />}
      </section>
    </div>
  );
}
