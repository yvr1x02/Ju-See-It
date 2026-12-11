"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import { localeNames, locales } from "@/lib/locales";

// A disclosure button with the four languages as links: each keeps the current page (ADR-0004).
// Links rather than an ARIA menu, so screen readers and keyboards use them as ordinary links.
export function LanguageSwitcher() {
  const t = useTranslations("Layout");
  const current = useLocale();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div
      ref={rootRef}
      className="relative"
      onBlur={(event) => {
        // Closes when the focus leaves the switcher (Tab past the last language).
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((value) => !value)}
        className="flex min-h-11 items-center gap-2 rounded-full border border-border-strong px-4 text-small font-semibold uppercase text-ink hover:bg-raised"
      >
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z" />
        </svg>
        {/* The visible code starts the name (label-content-name-mismatch), then the rest for screen readers. */}
        {current}
        <span className="sr-only">
          {" "}
          {t("language")}: {localeNames[current as keyof typeof localeNames]}
        </span>
        <svg
          aria-hidden="true"
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          className={open ? "rotate-180" : undefined}
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      <ul
        id={listId}
        hidden={!open}
        className="absolute right-0 z-50 mt-2 min-w-44 rounded-control border border-border bg-surface p-1 shadow-lg shadow-black/40"
      >
        {locales.map((locale) => {
          const isCurrent = locale === current;
          return (
            <li key={locale}>
              <Link
                href={pathname}
                locale={locale}
                lang={locale}
                hrefLang={locale}
                aria-current={isCurrent ? "true" : undefined}
                onClick={() => setOpen(false)}
                className={`flex min-h-11 items-center justify-between gap-4 rounded-lg px-3 text-small no-underline ${
                  isCurrent ? "bg-plum font-semibold text-ink" : "text-ink hover:bg-raised"
                }`}
              >
                {localeNames[locale]}
                {isCurrent ? (
                  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" className="text-pistachio">
                    <path d="M5 12l5 5 9-10" />
                  </svg>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
