import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { MovieCard } from "@/components/movie-card";
import { MovieRow } from "@/components/movie-row";
import { getPremiseMatches } from "@/lib/tmdb/premise";
import { Suspense } from "react";
import { Poster } from "@/components/poster";
import { TmdbProblem } from "@/components/tmdb-problem";
import { WhereToWatch } from "@/components/where-to-watch";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/lib/locales";
import { isSelf } from "@/lib/filmography";
import { inCinemaWindow, showtimeLinks, yearOf } from "@/lib/movie-facts";
import { getPreferences } from "@/lib/preferences-server";
import { getSession } from "@/lib/session-server";
import { getAccountStates } from "@/lib/tmdb/account";
import { MovieActions } from "@/components/movie-actions";
import { TmdbNotFoundError } from "@/lib/tmdb/client";
import { getMovie, tmdbWatchPage, type MovieDetails } from "@/lib/tmdb/movie";
import { getCountries } from "@/lib/tmdb/providers";
import { groupProviders } from "@/lib/watch-providers";

function movieId(raw: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) notFound();
  return id;
}

export async function generateMetadata({ params }: PageProps<"/[locale]/movie/[id]">): Promise<Metadata> {
  const { locale, id } = await params;
  try {
    const { region } = await getPreferences();
    const movie = await getMovie(movieId(id), locale as Locale, region);
    const year = yearOf(movie.releaseDate);
    return { title: year ? `${movie.title} (${year})` : movie.title };
  } catch {
    return {};
  }
}

export default async function MoviePage({ params }: PageProps<"/[locale]/movie/[id]">) {
  const { locale: rawLocale, id: rawId } = await params;
  const locale = rawLocale as Locale;
  setRequestLocale(locale);
  const id = movieId(rawId);
  const { region, platforms } = await getPreferences();

  let movie: MovieDetails;
  try {
    movie = await getMovie(id, locale, region);
  } catch (error) {
    if (error instanceof TmdbNotFoundError) notFound();
    return <TmdbProblem error={error} />;
  }
  const session = await getSession();
  const [countries, states] = await Promise.all([
    getCountries(locale).catch(() => []),
    session ? getAccountStates(session, movie.id).catch(() => null) : null,
  ]);
  const login = `/api/auth/login?${new URLSearchParams({ locale, next: `/${locale}/movie/${movie.id}` })}`;
  const countryName = countries.find((country) => country.code === region)?.name ?? region;

  const t = await getTranslations("Movie");
  const format = await getFormatter();
  const day = (date: string) => format.dateTime(new Date(`${date}T00:00:00Z`), { dateStyle: "long", timeZone: "UTC" });
  const year = yearOf(movie.releaseDate);
  const groups = groupProviders(movie.providers, platforms);
  const today = new Date().toISOString().slice(0, 10);
  const nextCinema = movie.releases.find((release) => release.kind === "cinema" && release.date >= today);

  const facts = [
    year ? String(year) : null,
    movie.runtime ? t("runtime", { hours: Math.floor(movie.runtime / 60), minutes: movie.runtime % 60 }) : null,
    movie.genres.map((genre) => genre.name).join(", ") || null,
    movie.certification,
  ].filter(Boolean);

  return (
    <article className="flex flex-col gap-10">
      {/* On the phone the poster stays small beside the title; actions and dates use the full width below. */}
      <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-4 gap-y-5 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-x-8 md:grid-cols-[15rem_minmax(0,1fr)]">
        <div className="md:row-span-2">
          <Poster path={movie.posterPath} size="w500" alt={t("posterOf", { title: movie.title })} priority />
        </div>
        <div className="flex min-w-0 flex-col gap-3 sm:gap-4">
          <div className="flex flex-col gap-2">
            <h1 className="font-display text-[clamp(1.75rem,7vw,var(--text-h1))] leading-tight font-bold">{movie.title}</h1>
            {movie.originalTitle && movie.originalTitle !== movie.title ? (
              <p className="text-ink-muted">{t("originalTitle", { title: movie.originalTitle })}</p>
            ) : null}
            {movie.tagline ? <p className="font-display text-xl italic text-ink-muted">{movie.tagline}</p> : null}
          </div>
          <p className="text-ink-muted">
            {facts.join(" · ")}
            {movie.voteCount > 0 ? (
              <>
                {" · "}
                <span className="font-semibold text-amber">
                  ★ {t("rating", { value: movie.voteAverage })}
                </span>
                <span className="sr-only"> {t("votes", { count: movie.voteCount })}</span>
              </>
            ) : null}
          </p>
          {groups.length ? (
            // The page's key fact, without scrolling: where it streams, linked to the full list below.
            <a href="#where-title" className="self-start font-semibold text-pistachio">
              {t("streamingSummary", {
                kind: groups[0].kind,
                names: groups[0].providers
                  .slice(0, 3)
                  .map((provider) => provider.name)
                  .join(", "),
              })}
            </a>
          ) : null}
          {movie.directors.length ? (
            <p>
              {t("directedBy")}{" "}
              {movie.directors.map((director, index) => (
                <span key={director.id}>
                  {index > 0 ? ", " : ""}
                  <Link href={`/person/${director.id}`}>{director.name}</Link>
                </span>
              ))}
            </p>
          ) : null}
        </div>
        <div className="col-span-2 flex min-w-0 flex-col gap-4 md:col-span-1 md:col-start-2">
          <div className="flex flex-wrap gap-3">
            {movie.trailer ? (
              <a
                href={movie.trailer}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-11 items-center gap-2 rounded-control bg-rust px-5 font-semibold text-white no-underline hover:brightness-110"
              >
                <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M7 5v14l12-7z" />
                </svg>
                {t("trailer")}
                <span className="sr-only"> {t("newTab")}</span>
              </a>
            ) : null}
          </div>
          <MovieActions movieId={movie.id} title={movie.title} initial={states} loggedIn={session !== null} loginHref={login} />
          {movie.releases.length ? (
            <ul className="flex flex-wrap gap-2 text-small">
              {movie.releases.map((release) => (
                <li key={release.kind} className="rounded-full border border-border px-3 py-1 text-ink-muted">
                  {t(`release.${release.kind}`, { country: countryName, date: day(release.date) })}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>

      <WhereToWatch
        groups={groups}
        countryName={countryName}
        watchPage={tmdbWatchPage(movie.id, region)}
        hasPlatforms={platforms.length > 0}
        notStreamingNote={nextCinema ? t("inCinemasFrom", { date: day(nextCinema.date) }) : null}
      />

      {inCinemaWindow(movie.releases, today) ? (
        <section aria-labelledby="showtimes-title" className="flex flex-col gap-3 rounded-card border border-border bg-surface p-5">
          <h2 id="showtimes-title" className="font-display text-h2 font-semibold">
            {t("showtimes")}
          </h2>
          <p className="text-small text-ink-muted">{t("showtimesHint")}</p>
          <ul className="flex flex-wrap gap-2">
            {showtimeLinks(movie.title).map((site) => (
              <li key={site.name}>
                <a
                  href={site.href}
                  rel="noopener noreferrer"
                  className="flex min-h-11 items-center rounded-full border border-border-strong px-4 text-small font-semibold text-ink no-underline hover:bg-raised"
                >
                  {site.name === "Google" ? t("showtimesSearch") : site.name}
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="overview-title" className="flex max-w-3xl flex-col gap-3">
        <h2 id="overview-title" className="font-display text-h2 font-semibold">
          {t("overview")}
        </h2>
        {movie.overviewLanguage === "en" ? <p className="text-small text-ink-muted">{t("overviewInEnglish")}</p> : null}
        {movie.overview ? (
          <p lang={movie.overviewLanguage ?? undefined}>{movie.overview}</p>
        ) : (
          <p className="text-ink-muted">{t("noOverview")}</p>
        )}
      </section>

      {movie.cast.length ? (
        <section aria-labelledby="cast-title" className="flex flex-col gap-4">
          <h2 id="cast-title" className="font-display text-h2 font-semibold">
            {t("cast")}
          </h2>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3 lg:grid-cols-4">
            {movie.cast.map((person) => (
              <li key={person.id} className="flex flex-col">
                <Link href={`/person/${person.id}`} className="font-semibold">
                  {person.name}
                </Link>
                {person.role ? <span className="text-small text-ink-muted">{isSelf(person.role) ? t("asSelf", { gender: person.gender }) : person.role}</span> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {movie.collection ? (
        <p className="text-ink-muted">{t("collection", { name: movie.collection.name })}</p>
      ) : null}

      <Suspense fallback={null}>
        <SamePremise id={movie.id} genreIds={movie.genres.map((genre) => genre.id)} locale={locale} />
      </Suspense>

      {movie.recommendations.length ? (
        <section aria-labelledby="recommended-title" className="flex flex-col gap-4">
          <h2 id="recommended-title" className="font-display text-h2 font-semibold">
            {t("recommended")}
          </h2>
          <MovieRow label={t("recommended")}>
            {movie.recommendations.map((recommended) => (
              <MovieCard key={recommended.id} movie={recommended} />
            ))}
          </MovieRow>
        </section>
      ) : null}
    </article>
  );
}

// "Stessa premessa" (SPEC, section 10): streamed after the rest of the page, and left out if TMDB fails.
async function SamePremise({ id, genreIds, locale }: { id: number; genreIds: number[]; locale: Locale }) {
  const matches = await getPremiseMatches(id, genreIds, locale).catch(() => []);
  if (!matches.length) return null;
  const t = await getTranslations("Movie");
  return (
    <section aria-labelledby="premise-title" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id="premise-title" className="font-display text-h2 font-semibold">
          {t("samePremise")}
        </h2>
        <p className="text-small text-ink-muted">{t("samePremiseHint")}</p>
      </div>
      <MovieRow label={t("samePremise")}>
        {matches.map(({ movie, keywords }) => (
          <MovieCard
            key={movie.id}
            movie={movie}
            note={
              <>
                {t("premiseLink")} <span lang="en">{keywords.map((keyword) => keyword.name).join(", ")}</span>
              </>
            }
          />
        ))}
      </MovieRow>
    </section>
  );
}
