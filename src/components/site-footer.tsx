import { useTranslations } from "next-intl";

// Attributions required by TMDB and JustWatch, on every page (ADR-0002).
export function SiteFooter() {
  const t = useTranslations("Footer");
  return (
    <footer className="mt-auto border-t border-border">
      <div className="mx-auto flex max-w-7xl flex-col gap-1 px-5 py-6 text-small text-ink-muted sm:px-8">
        <p>{t("unofficial")}</p>
        <p lang="en">
          <a href="https://www.themoviedb.org" className="font-semibold">
            TMDB
          </a>
          {" · "}
          {t("tmdbNotice")}
        </p>
        <p>
          <a href="https://www.justwatch.com">{t("providers")}</a> {t("noCommercial")}
        </p>
      </div>
    </footer>
  );
}
