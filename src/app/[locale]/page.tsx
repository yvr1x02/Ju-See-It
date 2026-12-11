import { getTranslations, setRequestLocale } from "next-intl/server";
import { use } from "react";
import { Greeting } from "@/components/greeting";
import { TmdbNotConfiguredError } from "@/lib/tmdb/client";
import { getMovieGenres, type Genre } from "@/lib/tmdb/genres";
import type { Locale } from "@/lib/locales";

// Rebuilt at most every 6 hours (ADR-0003), so a TMDB outage at build time does not stay for 7 days.
export const revalidate = 21600;

// M0: the shell of the Home. Genres prove the TMDB client, its cache and the interface language end to end.
async function loadGenres(locale: Locale): Promise<{ genres: Genre[] } | { problem: "notConfigured" | "unavailable" }> {
  try {
    return { genres: await getMovieGenres(locale) };
  } catch (error) {
    return { problem: error instanceof TmdbNotConfiguredError ? "notConfigured" : "unavailable" };
  }
}

export default function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = use(params) as { locale: Locale };
  setRequestLocale(locale);
  return <Home locale={locale} />;
}

async function Home({ locale }: { locale: Locale }) {
  const t = await getTranslations("Home");
  const result = await loadGenres(locale);

  return (
    <div className="flex flex-col gap-12">
      <section className="flex max-w-3xl flex-col gap-4">
        <h1 className="font-display text-h1 font-bold">
          <Greeting />
        </h1>
        <p className="text-ink-muted">{t("intro")}</p>
        <p className="text-small text-ink-muted">{t("comingSoon")}</p>
      </section>

      <section aria-labelledby="genres-title" className="flex flex-col gap-4">
        <h2 id="genres-title" className="font-display text-h2 font-semibold">
          {t("genresTitle")}
        </h2>
        {"genres" in result ? (
          <>
            <p className="text-small text-ink-muted">{t("genresCount", { count: result.genres.length })}</p>
            <ul className="flex flex-wrap gap-2">
              {result.genres.map((genre) => (
                <li key={genre.id} className="rounded-full bg-olive px-4 py-2 text-small font-semibold text-ink">
                  {genre.name}
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p role="status" className="text-ink-muted">
            {t(result.problem === "notConfigured" ? "genresNotConfigured" : "genresUnavailable")}
          </p>
        )}
      </section>
    </div>
  );
}
