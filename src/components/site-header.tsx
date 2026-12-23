"use client";

import { useTranslations } from "next-intl";
import Image from "next/image";
import { Link, usePathname } from "@/i18n/navigation";

/** The pages that on the phone show their title in the header, in place of the logo (2026-12-23). */
function useHeaderTitle(pathname: string): string | null {
  const list = useTranslations("List");
  const tonight = useTranslations("Tonight");
  const stats = useTranslations("Stats");
  if (pathname === "/list" || pathname === "/lists" || pathname === "/lists/shared") return list("title");
  if (pathname === "/tonight") return tonight("title");
  if (pathname === "/stats") return stats("title");
  return null;
}

const iconLink = "flex size-11 shrink-0 items-center justify-center rounded-full text-ink no-underline hover:bg-raised sm:hidden";

/**
 * The header: the logo and, at its side, the search and the links. On the phone some pages have their title
 * here instead of the logo, so the films start higher: the page keeps its own h1 for screen readers
 * (`max-sm:sr-only`), and this copy is only drawn. The search page starts with its own field: no header there.
 */
export function SiteHeader({ children }: { children: React.ReactNode }) {
  const t = useTranslations("Layout");
  const listT = useTranslations("List");
  const statsT = useTranslations("Stats");
  const pathname = usePathname();
  const title = useHeaderTitle(pathname);
  return (
    <header className={`border-b border-border ${pathname === "/search" ? "max-sm:hidden" : ""}`}>
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-2 sm:gap-3 sm:px-8 sm:py-3">
        {title ? (
          <div className="flex min-w-0 items-center sm:hidden">
            {pathname === "/stats" ? (
              <Link href="/list" aria-label={statsT("back")} className={`${iconLink} -ml-2`}>
                <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M15 5l-7 7 7 7" />
                </svg>
              </Link>
            ) : null}
            <span aria-hidden="true" className="ml-1 font-display text-[clamp(1.125rem,6.2vw,1.5rem)] leading-tight font-bold">
              {title}
            </span>
          </div>
        ) : null}
        <Link href="/" aria-label={t("home")} className={`flex min-h-11 items-center rounded-control no-underline ${title ? "max-sm:hidden" : ""}`}>
          {/* The user's own logo, for personal use (2026-12-14). The link's name is "Home"; the image is decoration. */}
          <Image src="/logo.png" alt="" width={417} height={120} priority className="h-10 w-auto sm:h-11" />
        </Link>
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          {pathname === "/list" ? (
            <Link href="/stats" aria-label={listT("statsCta")} className={iconLink}>
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <path d="M5 20V11M12 20V5M19 20v-6" />
              </svg>
            </Link>
          ) : null}
          {children}
        </div>
      </div>
    </header>
  );
}
