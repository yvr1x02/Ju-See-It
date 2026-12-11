"use client";

import { useTranslations } from "next-intl";

// Unexpected errors: a message in the page's language, never the error itself.
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const t = useTranslations("Problems");
  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <h1 className="font-display text-h1 font-bold">{t("errorTitle")}</h1>
      <p className="text-ink-muted">{t("unavailable")}</p>
      <div>
        <button type="button" onClick={reset} className="min-h-11 rounded-control border border-border-strong px-5 font-semibold text-ink hover:bg-raised">
          {t("retry")}
        </button>
      </div>
    </div>
  );
}
