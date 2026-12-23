import { Suspense } from "react";
import { FadeImage } from "@/components/fade-image";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { Greeting } from "@/components/greeting";
import { MovieCard } from "@/components/movie-card";
import { MovieLink } from "@/components/movie-link";
import { MovieRow } from "@/components/movie-row";
import { MyPlatforms } from "@/components/my-platforms";
import { PushQuestion } from "@/components/push-settings";
import { Poster } from "@/components/poster";
import { TmdbProblem } from "@/components/tmdb-problem";
import { Link } from "@/i18n/navigation";
import { isDatabaseConfigured } from "@/lib/db/client";
import type { Locale } from "@/lib/locales";
import { getPreferences } from "@/lib/preferences-server";
import { getSession } from "@/lib/session-server";
import { getNewOnStreaming, getNowPlaying, getTrending, type CinemaMovie, type FeaturedMovie } from "@/lib/tmdb/discovery";
import { getMovieGenres } from "@/lib/tmdb/genres";
import { tmdbImage } from "@/lib/tmdb/images";
import { getCountries } from "@/lib/tmdb/providers";
import type { MovieSummary } from "@/lib/tmdb/types";

// The Home (SPEC, section 1). It follows the visitor's country and platforms (cookies), so it is rendered
// per request; TMDB's answers still come from the shared cache (ADR-0003).

type Settled<T> = { ok: true; value: T } | { ok: false; error: unknown };
const settle = <T,>(promise: Promise<T>): Promise<Settled<T>> =>
  promise.then(
    (value) => ({ ok: true as const, value }),
    (error: unknown) => ({ ok: false as const, error }),
  );

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale: rawLocale } = await params;
  const locale = rawLocale as Locale;
  setRequestLocale(locale);
  const { region, platforms } = await getPreferences();
  const session = await getSession();
  const t = await getTranslations("Home");

  const [nowPlaying, trending, streaming, genres, countries] = await Promise.all([
    settle(getNowPlaying(region, locale)),
    settle(getTrending(locale)),
    settle(getNewOnStreaming(region, locale)),
    settle(getMovieGenres(locale)),
    getCountries(locale).catch(() => []),
  ]);
  const country = countries.find((candidate) => candidate.code === region)?.name ?? region;
  const featured = nowPlaying.ok ? nowPlaying.value.featured : null;

  return (
    <div className="flex flex-col gap-10">
      <section className="flex max-w-3xl flex-col gap-3">
        <h1 className="font-display text-h1 font-bold">
          <Greeting />
        </h1>
        {/* On the phone the two buttons are one under the other, the same width; side by side from sm. */}
        <div className="grid gap-3 sm:flex sm:flex-wrap">
          <Link href="/tonight" className="btn btn-primary">
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />
            </svg>
            {t("tonightCta")}
          </Link>
          <Link href="/releases" className="btn btn-outline">
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
              <path d="M3.5 10h17M8 3v4M16 3v4" />
            </svg>
            {t("releasesCta")}
          </Link>
        </div>
      </section>

      {/* Only in the installed app, logged in, until answered (ADR-0009). */}
      {session && isDatabaseConfigured() ? <PushQuestion /> : null}

      {/* What leaves the user's platforms soon or just arrived (ADR-0006), first, only when there is some
          (2026-12-15). Streamed in, so it never holds the Home back. */}
      {session && platforms.length ? (
        <Suspense fallback={null}>
          <MyPlatforms session={session} locale={locale} region={region} platforms={platforms} part="news" />
        </Suspense>
      ) : null}

      {/* Each section has its own shape, so they don't all look like the same row of posters (2026-12-15):
          the cinema with the film in the spotlight and posters, the trending films as a ranking, the new on streaming as posters. */}
      <section aria-labelledby="now-playing-title" className="flex flex-col gap-4">
        <h2 id="now-playing-title" className="font-display text-h2 font-semibold">
          {t("nowPlaying", { country })}
        </h2>
        {!nowPlaying.ok ? (
          <TmdbProblem error={nowPlaying.error} />
        ) : nowPlaying.value.movies.length ? (
          <>
            {featured ? <Featured movie={featured} /> : null}
            <CinemaRow movies={nowPlaying.value.movies.filter((movie) => movie.id !== featured?.id)} label={t("nowPlaying", { country })} />
          </>
        ) : (
          <p className="text-ink-muted">{t("noneNowPlaying")}</p>
        )}
      </section>

      <section aria-labelledby="trending-title" className="flex flex-col gap-4">
        <h2 id="trending-title" className="font-display text-h2 font-semibold">
          {t("trending")}
        </h2>
        {!trending.ok ? (
          <TmdbProblem error={trending.error} />
        ) : trending.value.length ? (
          <Ranking movies={trending.value.slice(0, 10)} label={t("trending")} />
        ) : (
          <p className="text-ink-muted">{t("noneTrending")}</p>
        )}
      </section>

      <section aria-labelledby="new-on-streaming-title" className="flex flex-col gap-4">
        <h2 id="new-on-streaming-title" className="font-display text-h2 font-semibold">
          {t("newOnStreaming", { country })}
        </h2>
        {!streaming.ok ? (
          <TmdbProblem error={streaming.error} />
        ) : streaming.value.length ? (
          <MovieRow label={t("newOnStreaming", { country })}>
            {streaming.value.slice(0, 20).map((movie) => (
              <MovieCard key={movie.id} movie={movie} />
            ))}
          </MovieRow>
        ) : (
          <p className="text-ink-muted">{t("noneNewOnStreaming")}</p>
        )}
      </section>

      {/* The rest of what the user's lists have on their platforms, after the news (2026-12-15). */}
      {session && platforms.length ? (
        <Suspense fallback={null}>
          <MyPlatforms session={session} locale={locale} region={region} platforms={platforms} part="rest" />
        </Suspense>
      ) : null}

      <section aria-labelledby="genres-title" className="flex flex-col gap-4">
        <h2 id="genres-title" className="font-display text-h2 font-semibold">
          {t("genresTitle")}
        </h2>
        {genres.ok ? (
          <ul className="flex flex-wrap gap-2">
            {genres.value.map((genre) => (
              <li key={genre.id}>
                <Link
                  href={`/search?genre=${genre.id}`}
                  className="chip"
                >
                  {genre.name}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <TmdbProblem error={genres.error} />
        )}
      </section>
    </div>
  );
}

async function Featured({ movie }: { movie: FeaturedMovie & CinemaMovie }) {
  const t = await getTranslations("Home");
  const backdrop = tmdbImage(movie.backdropPath, "w1280");
  return (
    <section aria-labelledby="featured-title" className="relative isolate flex min-h-80 flex-col justify-end overflow-hidden rounded-card border border-border bg-surface sm:min-h-96">
      {backdrop ? (
        <FadeImage src={backdrop} alt="" fill unoptimized priority sizes="100vw" className="-z-10 object-cover opacity-90" />
      ) : (
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-br from-plum via-crimson to-rust opacity-60" />
      )}
      {/* The poster beside the title: the wide image alone doesn't say which film it is (2026-12-15). */}
      <div className="flex items-end gap-4 bg-gradient-to-t from-bg via-bg/85 to-transparent p-6 pt-24 sm:gap-6 sm:p-10 sm:pt-32">
        <span className="w-24 shrink-0 shadow-lg shadow-black/40 sm:w-40">
          <Poster path={movie.posterPath} size="w342" alt="" priority />
        </span>
        <div className="flex min-w-0 flex-col gap-3">
          <p className="text-small font-semibold text-ink-muted">{t("featured")}</p>
          <h3 id="featured-title" className="font-display text-h2 font-bold">
            {movie.title}
          </h3>
          {movie.overview ? <p className="line-clamp-3 max-w-2xl text-ink">{movie.overview}</p> : null}
          <Link
            href={`/movie/${movie.id}`}
            aria-label={`${t("featuredCta")}: ${movie.title}`}
            className="btn btn-outline self-start bg-bg/40 backdrop-blur-sm"
          >
            {t("featuredCta")}
          </Link>
        </div>
      </div>
    </section>
  );
}

/** The other films in cinemas: posters with the title, as a backdrop alone doesn't say which film it is. */
async function CinemaRow({ movies, label }: { movies: CinemaMovie[]; label: string }) {
  if (!movies.length) return null;
  const t = await getTranslations("Home");
  const format = await getFormatter();
  // Dates without a time: shown as the calendar day TMDB gives, whatever the time zone.
  const day = (date: string) => format.dateTime(new Date(`${date}T00:00:00Z`), { day: "numeric", month: "short", timeZone: "UTC" });
  return (
    <MovieRow label={label}>
      {movies.slice(0, 20).map((movie) => (
        <MovieCard key={movie.id} movie={movie} note={t("inCinemasSince", { date: day(movie.inCinemasSince) })} />
      ))}
    </MovieRow>
  );
}

/** The trending films as a ranking: a big position number beside each poster. */
function Ranking({ movies, label }: { movies: MovieSummary[]; label: string }) {
  return (
    <ol
      aria-label={label}
      className="-mx-5 flex snap-x scroll-px-5 gap-3 overflow-x-auto px-5 pb-3 sm:-mx-8 sm:scroll-px-8 sm:px-8 [&>li]:shrink-0 [&>li]:snap-start"
    >
      {movies.map((movie, index) => (
        <li key={movie.id}>
          {/* The list itself says the position to screen readers; the big number is only drawn. */}
          <MovieLink movie={{ id: movie.id, title: movie.title, posterPath: movie.posterPath, releaseDate: movie.releaseDate }} className="group flex items-start gap-1 text-ink no-underline">
            <span
              aria-hidden="true"
              className="font-display text-[4.5rem] font-bold leading-none text-transparent [-webkit-text-stroke:2px_var(--color-fuchsia)] sm:text-[6rem]"
            >
              {index + 1}
            </span>
            <span className="flex w-28 flex-col gap-2 sm:w-36">
              <Poster path={movie.posterPath} size="w342" alt="" className="transition-transform group-hover:-translate-y-1 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0" />
              <span className="line-clamp-2 text-small font-semibold leading-snug group-hover:underline">{movie.title}</span>
            </span>
          </MovieLink>
        </li>
      ))}
    </ol>
  );
}
