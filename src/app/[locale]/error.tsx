"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

// Unexpected errors: a message in the page's language, never the error itself; try again or go home.
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const t = useTranslations("Problems");
  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <h1 className="font-display text-h1 font-bold">{t("errorTitle")}</h1>
      <p className="text-ink-muted">{t("unavailable")}</p>
      <div className="grid gap-3 sm:flex">
        <button type="button" onClick={reset} className="btn btn-primary">
          {t("retry")}
        </button>
        <Link href="/" className="btn btn-outline">
          {t("home")}
        </Link>
      </div>
    </div>
  );
}
