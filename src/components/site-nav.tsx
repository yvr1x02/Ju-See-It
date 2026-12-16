"use client";

import { useTranslations } from "next-intl";
import { useLinkStatus } from "next/link";
import { Link, usePathname } from "@/i18n/navigation";
import { NewsDot, NewsLabel, useSharedNews } from "./shared-news";

type Item = {
  href: "/" | "/search" | "/tonight" | "/releases" | "/list" | "/stats" | "/settings";
  label: "navHome" | "navSearch" | "navTonight" | "navReleases" | "list" | "navStats" | "settings";
  icon: React.ReactNode;
  /** Five fit the phone's bar: the search is in the header, Statistiche is reached from La mia lista. */
  phone: boolean;
};

const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

const items: Item[] = [
  { href: "/", label: "navHome", phone: true, icon: <path {...stroke} d="M4 11l8-7 8 7v9h-5v-6H9v6H4z" /> },
  {
    href: "/search",
    label: "navSearch",
    // The search is the button in the header, which stays at hand while scrolling (2026-12-16).
    phone: false,
    icon: (
      <>
        <circle {...stroke} cx="11" cy="11" r="7" />
        <path {...stroke} d="M20 20l-3.5-3.5" />
      </>
    ),
  },
  { href: "/tonight", label: "navTonight", phone: true, icon: <path {...stroke} d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" /> },
  {
    href: "/releases",
    label: "navReleases",
    phone: true,
    icon: (
      <>
        <rect {...stroke} x="4" y="5" width="16" height="15" rx="2" />
        <path {...stroke} d="M4 10h16M9 3v4M15 3v4" />
      </>
    ),
  },
  { href: "/list", label: "list", phone: true, icon: <path {...stroke} d="M7 3h10v18l-5-4-5 4z" /> },
  { href: "/stats", label: "navStats", phone: false, icon: <path {...stroke} d="M5 20V11M12 20V5M19 20v-6" /> },
  {
    href: "/settings",
    label: "settings",
    phone: true,
    icon: (
      <>
        <path {...stroke} d="M4 7h10M18 7h2M4 17h4M12 17h8" />
        <circle {...stroke} cx="16" cy="7" r="2" />
        <circle {...stroke} cx="10" cy="17" r="2" />
      </>
    ),
  },
];

export function scrollToTop() {
  const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: smooth ? "smooth" : "auto" });
}

function isCurrent(pathname: string, href: Item["href"]) {
  // The user's own lists (/lists) are part of "La mia lista".
  if (href === "/list" && (pathname === "/lists" || pathname.startsWith("/lists/"))) return true;
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

/** The main links in the header, on wide screens (below, the bar at the bottom). */
export function HeaderNav() {
  const t = useTranslations("Layout");
  const pathname = usePathname();
  const news = useSharedNews();
  return (
    <nav aria-label={t("mainNav")} className="hidden lg:block">
      <ul className="flex items-center">
        {items
          .filter((item) => item.href !== "/" && item.href !== "/search")
          .map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={isCurrent(pathname, item.href) ? "page" : undefined}
                className="flex min-h-11 items-center rounded-full px-4 text-small font-semibold text-ink no-underline hover:bg-raised aria-[current=page]:text-pistachio"
              >
                {t(item.label)}
                {item.href === "/list" && news ? (
                  <>
                    <NewsDot className="ml-1.5" />
                    <NewsLabel count={news} />
                  </>
                ) : null}
              </Link>
            </li>
          ))}
      </ul>
    </nav>
  );
}

/** On phones and tablets, the same links at the bottom of the screen, within reach of the thumb. */
export function BottomNav() {
  const t = useTranslations("Layout");
  const pathname = usePathname();
  const news = useSharedNews();
  return (
    <nav aria-label={t("mainNav")} className="bottom-nav fixed inset-x-0 bottom-0 z-20 border-t border-border bg-bg/95 pt-1 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur lg:hidden">
      <ul className="mx-auto grid max-w-xl grid-cols-5 px-[max(0.5rem,env(safe-area-inset-left))]">
        {items
          .filter((item) => item.phone)
          .map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={isCurrent(pathname, item.href) ? "page" : undefined}
                onClick={(event) => {
                  // As in phone apps: tapping the section you are in, scrolled down, goes back to the top.
                  if (pathname === item.href && !window.location.search && window.scrollY > 0) {
                    event.preventDefault();
                    scrollToTop();
                  }
                }}
                className="group relative flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl px-0.5 text-center text-[0.6875rem] leading-tight font-semibold text-ink-muted no-underline aria-[current=page]:text-pistachio"
              >
                {/* The icon sits in a pill: lit for the section you are in, pulsing while a tapped one loads. */}
                <span className="relative flex h-8 w-14 items-center justify-center rounded-full transition-colors group-active:bg-raised group-aria-[current=page]:bg-pistachio/15">
                  <PendingMark />
                  <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" className="relative">
                    {item.icon}
                  </svg>
                  {/* Someone else added films to a shared list: a dot on the icon of La mia lista. */}
                  {item.href === "/list" && news ? <NewsDot className="absolute top-0.5 right-3" /> : null}
                </span>
                {t(item.label)}
                {item.href === "/list" && news ? <NewsLabel count={news} /> : null}
              </Link>
            </li>
          ))}
      </ul>
    </nav>
  );
}

// While the tapped item's page loads, its pill glows in the logo's gradient: the tap was received.
function PendingMark() {
  const { pending } = useLinkStatus();
  return pending ? (
    <span aria-hidden="true" className="absolute inset-0 rounded-full bg-gradient-to-r from-wine/60 to-rust/60 motion-safe:animate-pulse" />
  ) : null;
}
