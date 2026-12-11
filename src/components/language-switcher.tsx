"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { localeNames, locales } from "@/lib/locales";

// Plain links, so the switch works without JavaScript and every language keeps the same page (ADR-0004).
export function LanguageSwitcher() {
  const t = useTranslations("Layout");
  const current = useLocale();
  const pathname = usePathname();

  return (
    <nav aria-label={t("language")}>
      <ul className="flex flex-wrap gap-1">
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
                className={`flex min-h-11 min-w-11 items-center justify-center rounded-full px-3 text-small font-semibold uppercase no-underline ${
                  isCurrent ? "bg-plum text-ink" : "text-ink hover:bg-raised"
                }`}
              >
                {/* The visible code starts the name, then the full name for screen readers (label-content-name-mismatch). */}
                {locale}
                <span className="sr-only"> {localeNames[locale]}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
