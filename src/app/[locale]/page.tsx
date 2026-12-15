import { Suspense } from "react";
import { FadeImage } from "@/components/fade-image";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { Greeting } from "@/components/greeting";
import { MovieCard } from "@/components/movie-card";
import { MovieRow } from "@/components/movie-row";
import { PlatformDates } from "@/components/platform-dates";
import { TmdbProblem } from "@/components/tmdb-problem";
import { Link } from "@/i18n/navigation";
import { watchlistOnMyPlatforms } from "@/lib/home";
import type { Locale } from "@/lib/locales";
import { getPreferences } from "@/lib/preferences-server";
import { getSession } from "@/lib/session-server";
import { isStreamingAvailabilityConfigured } from "@/lib/streaming-availability-endpoints";
import { getListPage } from "@/lib/tmdb/account";
import { getNewOnStreaming, getNowPlaying, getTrending, type CinemaMovie, type FeaturedMovie } from "@/lib/tmdb/discovery";
import { getMovieGenres } from "@/lib/tmdb/genres";
import { tmdbImage } from "@/lib/tmdb/images";
import { getSubscriptionProviders } from "@/lib/tmdb/movie";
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

/** How many watchlist films are checked against the platforms: one request each (ADR-0003). */
const watchlistCheckLimit = 20;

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
        <p className="hidden text-ink-muted sm:block">{t("intro")}</p>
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

      {featured ? <Featured movie={featured} /> : null}

      {/* Leaving and new on the user's platforms (ADR-0006): streamed in, so they never hold the Home back. */}
      {session && platforms.length && isStreamingAvailabilityConfigured() ? (
        <Suspense fallback={null}>
          <PlatformDates session={session} locale={locale} region={region} platforms={platforms} />
        </Suspense>
      ) : null}

      {session && platforms.length ? <WatchlistOnPlatforms locale={locale} region={region} platforms={platforms} /> : null}

      <Row id="now-playing" title={t("nowPlaying", { country })} result={nowPlaying.ok ? { ok: true, value: nowPlaying.value.movies } : nowPlaying} empty={t("noneNowPlaying")} />
      <Row id="trending" title={t("trending")} result={trending} empty={t("noneTrending")} />
      <Row id="new-on-streaming" title={t("newOnStreaming", { country })} result={streaming} empty={t("noneNewOnStreaming")} />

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

async function Featured({ movie }: { movie: FeaturedMovie }) {
  const t = await getTranslations("Home");
  const backdrop = tmdbImage(movie.backdropPath, "w1280");
  return (
    <section aria-labelledby="featured-title" className="relative isolate flex min-h-80 flex-col justify-end overflow-hidden rounded-card border border-border bg-surface sm:min-h-96">
      {backdrop ? (
        <FadeImage src={backdrop} alt="" fill unoptimized priority sizes="100vw" className="-z-10 object-cover opacity-90" />
      ) : (
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-br from-plum via-crimson to-rust opacity-60" />
      )}
      <div className="flex flex-col gap-3 bg-gradient-to-t from-bg via-bg/85 to-transparent p-6 pt-24 sm:p-10 sm:pt-32">
        <p className="text-small font-semibold text-ink-muted">{t("featured")}</p>
        <h2 id="featured-title" className="font-display text-h2 font-bold">
          {movie.title}
        </h2>
        {movie.overview ? <p className="line-clamp-3 max-w-2xl text-ink">{movie.overview}</p> : null}
        <Link
          href={`/movie/${movie.id}`}
          aria-label={`${t("featuredCta")}: ${movie.title}`}
          className="btn btn-outline self-start bg-bg/40 backdrop-blur-sm"
        >
          {t("featuredCta")}
        </Link>
      </div>
    </section>
  );
}

async function Row({ id, title, result, empty }: { id: string; title: string; result: Settled<(MovieSummary | CinemaMovie)[]>; empty: string }) {
  const t = await getTranslations("Home");
  const format = await getFormatter();
  // Dates without a time: shown as the calendar day TMDB gives, whatever the time zone.
  const day = (date: string) => format.dateTime(new Date(`${date}T00:00:00Z`), { day: "numeric", month: "short", timeZone: "UTC" });
  return (
    <section aria-labelledby={`${id}-title`} className="flex flex-col gap-4">
      <h2 id={`${id}-title`} className="font-display text-h2 font-semibold">
        {title}
      </h2>
      {!result.ok ? (
        <TmdbProblem error={result.error} />
      ) : result.value.length ? (
        <MovieRow label={title}>
          {result.value.slice(0, 20).map((movie) => (
            <MovieCard key={movie.id} movie={movie} note={"inCinemasSince" in movie ? t("inCinemasSince", { date: day(movie.inCinemasSince) }) : undefined} />
          ))}
        </MovieRow>
      ) : (
        <p className="text-ink-muted">{empty}</p>
      )}
    </section>
  );
}

async function WatchlistOnPlatforms({ locale, region, platforms }: { locale: Locale; region: string; platforms: number[] }) {
  const t = await getTranslations("Home");
  const session = await getSession();
  if (!session) return null;
  let matches: ReturnType<typeof watchlistOnMyPlatforms<MovieSummary, Awaited<ReturnType<typeof getSubscriptionProviders>>[number]>>;
  try {
    const watchlist = (await getListPage(session, "watchlist", locale, 1)).movies.slice(0, watchlistCheckLimit);
    const providers = await Promise.all(watchlist.map((movie) => getSubscriptionProviders(movie.id, region).catch(() => [])));
    matches = watchlistOnMyPlatforms(watchlist, providers, platforms);
  } catch {
    // The rest of the Home doesn't depend on the list: this row just stays out.
    return null;
  }
  return (
    <section aria-labelledby="watchlist-title" className="flex flex-col gap-4">
      <h2 id="watchlist-title" className="font-display text-h2 font-semibold">
        {t("watchlistOnPlatforms")}
      </h2>
      {matches.length ? (
        <MovieRow label={t("watchlistOnPlatforms")}>
          {matches.map(({ movie, platform }) => (
            <MovieCard key={movie.id} movie={movie} note={t("onPlatform", { platform: platform.name })} />
          ))}
        </MovieRow>
      ) : (
        <p className="text-ink-muted">
          {t("watchlistNoneOnPlatforms")} <Link href="/list">{t("openList")}</Link>
        </p>
      )}
    </section>
  );
}
