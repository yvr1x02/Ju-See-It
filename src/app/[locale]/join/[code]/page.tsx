import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { JoinSharedListButton } from "@/components/shared-list-controls";
import { SharedProblem } from "@/components/shared-problem";
import { redirect } from "@/i18n/navigation";
import { database } from "@/lib/db/client";
import { verifiedMember } from "@/lib/db/member";
import { getSharedListInvite, isSharedListMember, SharedListNotFoundError, type SharedListInvite } from "@/lib/db/shared-lists";
import type { Locale } from "@/lib/locales";
import { getSession } from "@/lib/session-server";
import { isInviteCode } from "@/lib/shared-lists";

export async function generateMetadata({ params }: PageProps<"/[locale]/join/[code]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Shared" });
  // The list's name stays out of the title: a link preview shows only that it is an invite.
  return { title: t("join.title"), robots: { index: false } };
}

// The page of an invite link (ADR-0005): the list's name and who is in it, then the login or "Entra".
// Someone already in the list goes straight to it.
export default async function JoinPage({ params }: PageProps<"/[locale]/join/[code]">) {
  const { locale: rawLocale, code } = await params;
  const locale = rawLocale as Locale;
  setRequestLocale(locale);
  const t = await getTranslations("Shared");
  const session = await getSession();

  let invite: SharedListInvite | null = null;
  let problem: unknown = null;
  let member = false;
  if (isInviteCode(code)) {
    try {
      const sql = await database();
      invite = await getSharedListInvite(sql, code);
      if (session) {
        member = await isSharedListMember(sql, invite.id, (await verifiedMember(session)).accountId);
      }
    } catch (error) {
      if (!(error instanceof SharedListNotFoundError)) problem = error;
    }
  }
  if (invite && member) redirect({ href: `/lists/shared/${invite.id}`, locale });

  const login = `/api/auth/login?${new URLSearchParams({ locale, next: `/${locale}/join/${code}` })}`;
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-5">
      <h1 className="font-display text-h1 font-bold">{t("join.title")}</h1>
      {problem ? (
        <SharedProblem error={problem} />
      ) : invite ? (
        <div className="flex flex-col gap-4 rounded-card border border-border bg-surface p-5">
          <p className="font-display text-h2 font-semibold">{invite.name}</p>
          <p className="text-ink-muted">{t("members", { names: invite.members.join(", ") })}</p>
          <p>{t("join.intro")}</p>
          {session ? (
            <JoinSharedListButton code={code} />
          ) : (
            // A plain link: the login is a page change (TMDB, then back here).
            <a href={login} className="btn btn-primary self-start px-5">
              {t("join.login")}
            </a>
          )}
        </div>
      ) : (
        <p role="alert" className="rounded-card border border-rust bg-surface p-4">
          {t("join.invalid")}
        </p>
      )}
    </div>
  );
}
