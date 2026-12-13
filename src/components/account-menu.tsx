"use client";

import { useLocale, useTranslations } from "next-intl";
import { usePathname } from "@/i18n/navigation";
import { useAccount } from "./use-account";

// Login and logout in the header. Login is a plain link to the server (not a client-side navigation):
// the server sends the browser on to TMDB. Logout is a form, so it works without JavaScript too.
export function AccountMenu() {
  const t = useTranslations("Account");
  const locale = useLocale();
  const pathname = usePathname();
  const { data, isPending } = useAccount();
  const pill = "flex min-h-11 items-center rounded-full px-3 text-small font-semibold whitespace-nowrap sm:px-4";

  if (isPending) return <span aria-hidden="true" className="inline-block min-h-11 w-20" />;

  if (data?.loggedIn) {
    return (
      <form action="/api/auth/logout" method="post">
        <input type="hidden" name="locale" value={locale} />
        <button type="submit" className={`${pill} border border-border-strong text-ink hover:bg-raised`}>
          {t("logout")}
          <span className="sr-only"> ({data.name})</span>
        </button>
      </form>
    );
  }

  const login = `/api/auth/login?${new URLSearchParams({ locale, next: `/${locale}${pathname === "/" ? "" : pathname}` })}`;
  return (
    <a href={login} className={`${pill} bg-wine text-white no-underline hover:brightness-110`}>
      <span className="sm:hidden">{t("loginShort")}</span>
      <span className="hidden sm:inline">{t("login")}</span>
    </a>
  );
}
