import type { Metadata } from "next";
import { FadeImage } from "@/components/fade-image";
import { ImageViewer, type ViewerImage } from "@/components/image-viewer";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { MovieCard } from "@/components/movie-card";
import { MovieRow } from "@/components/movie-row";
import { EndsAt } from "@/components/ends-at";
import { Poster } from "@/components/poster";
import { TmdbProblem } from "@/components/tmdb-problem";
import { TrailerPlayer } from "@/components/trailer-player";
import { WhereToWatch } from "@/components/where-to-watch";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/lib/locales";
import { isSelf } from "@/lib/filmography";
import { inCinemaWindow, showtimeLinks, yearOf } from "@/lib/movie-facts";
import { getPreferences } from "@/lib/preferences-server";
import { getSession } from "@/lib/session-server";
import { getAccountStates } from "@/lib/tmdb/account";
import { MovieActions } from "@/components/movie-actions";
import { MovieUserLists } from "@/components/user-list-controls";
import { MovieSharedLists } from "@/components/shared-list-controls";
import { isDatabaseConfigured } from "@/lib/db/client";
import { TmdbNotFoundError } from "@/lib/tmdb/client";
import { getMovie, getSaga, tmdbWatchPage, type MovieDetails, type Saga } from "@/lib/tmdb/movie";
import { tmdbImage } from "@/lib/tmdb/images";
import { getCountries } from "@/lib/tmdb/providers";
import { groupProviders } from "@/lib/watch-providers";

/** How many films of a saga are checked for "seen": one request each (ADR-0003). */
const sagaSeenLimit = 12;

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
  const [countries, states, saga] = await Promise.all([
    getCountries(locale).catch(() => []),
    session ? getAccountStates(session, movie.id).catch(() => null) : null,
    // A saga with only this film tells nothing: it is shown from two films up.
    movie.collection
      ? getSaga(movie.collection.id, locale)
          .then((found): Saga | null => (found.parts.length > 1 ? found : null))
          .catch(() => null)
      : null,
  ]);
  // Which films of the saga the user has seen (voted): one request each, for the user only, never cached.
  const sagaSeen = new Set<number>();
  if (session && saga) {
    const others = saga.parts.filter((part) => part.id !== movie.id).slice(0, sagaSeenLimit);
    const seen = await Promise.all(others.map((part) => getAccountStates(session, part.id).catch(() => null)));
    others.forEach((part, index) => {
      if (seen[index]?.rating != null) sagaSeen.add(part.id);
    });
    if (states?.rating != null) sagaSeen.add(movie.id);
  }
  const sagaPosition = saga ? saga.parts.findIndex((part) => part.id === movie.id) + 1 : 0;
  const login = `/api/auth/login?${new URLSearchParams({ locale, next: `/${locale}/movie/${movie.id}` })}`;
  const countryName = countries.find((country) => country.code === region)?.name ?? region;

  const t = await getTranslations("Movie");
  const format = await getFormatter();
  const day = (date: string) => format.dateTime(new Date(`${date}T00:00:00Z`), { dateStyle: "long", timeZone: "UTC" });
  const year = yearOf(movie.releaseDate);
  const groups = groupProviders(movie.providers, platforms);
  const today = new Date().toISOString().slice(0, 10);
  const nextCinema = movie.releases.find((release) => release.kind === "cinema" && release.date >= today);

  // Year and length never break inside ("1 h" and "58 min" apart); the genres, which can be long, may.
  const shortFacts = [year ? String(year) : null, movie.runtime ? t("runtime", { hours: Math.floor(movie.runtime / 60), minutes: movie.runtime % 60 }) : null].filter(
    (fact): fact is string => fact !== null,
  );
  const genres = movie.genres.map((genre) => genre.name).join(", ");
  const facts = genres ? [...shortFacts, genres] : shortFacts;

  const backdrop = tmdbImage(movie.backdropPath, "w1280");
  // Tapping the poster opens it full screen, with the film's still beside it.
  const viewerImages: ViewerImage[] = [
    { path: movie.posterPath, alt: t("posterOf", { title: movie.title }), width: 1000, height: 1500 },
    { path: movie.backdropPath, alt: t("backdropOf", { title: movie.title }), width: 1920, height: 1080 },
  ].flatMap(({ path, ...image }) => {
    const src = tmdbImage(path, "original");
    return src ? [{ src, ...image }] : [];
  });

  return (
    <article className="relative isolate flex flex-col gap-10">
      {/* The film's own still across the top, fading into the page: decoration behind poster and title. */}
      {backdrop ? (
        <div aria-hidden="true" className="absolute inset-x-[-1.25rem] -top-8 -z-10 h-72 overflow-hidden sm:inset-x-[-2rem] sm:-top-10 sm:h-[28rem]">
          <FadeImage src={backdrop} alt="" fill unoptimized priority sizes="100vw" className="object-cover object-top opacity-85" />
          <div className="absolute inset-0 bg-gradient-to-b from-bg/10 via-bg/45 to-bg" />
        </div>
      ) : null}
      {/* On the phone only the title and the short facts sit beside the small poster; the tagline, where it streams,
          when it ends, the director and the saga take the full width below, then the actions. From sm up they all
          stay in the column beside the poster. */}
      <div className={`grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-4 gap-y-4 sm:grid-rows-[auto_1fr_auto] md:grid-rows-[auto_auto_1fr] sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-x-8 md:grid-cols-[15rem_minmax(0,1fr)] ${backdrop ? "pt-28 sm:pt-56" : ""}`}>
        {/* On the phone the poster sits at the foot of its row, level with the text beside it: a long title
            grows upward over the still, never below the poster. */}
        <div className="self-end sm:row-span-2 sm:self-start md:row-span-3">
          {viewerImages.length ? (
            <ImageViewer images={viewerImages} label={t("imagesOf", { title: movie.title })}>
              <Poster path={movie.posterPath} size="w500" alt={t("posterOf", { title: movie.title })} priority className="shadow-[0_12px_32px_rgb(0_0_0/0.6)]" />
            </ImageViewer>
          ) : (
            <Poster path={movie.posterPath} size="w500" alt={t("posterOf", { title: movie.title })} priority className="shadow-[0_12px_32px_rgb(0_0_0/0.6)]" />
          )}
        </div>
        {/* Beside the poster on the phone, its foot level with the poster's: only the title, as on a film card. */}
        <div className="min-w-0 self-end sm:self-start">
          <h1 className="font-display text-[clamp(1.375rem,6vw,var(--text-h1))] leading-tight font-bold">{movie.title}</h1>
        </div>
        <div className="col-span-2 flex min-w-0 flex-col gap-3 sm:col-span-1 sm:col-start-2 sm:gap-4">
          {/* Original title, vote, year, length and genres under the poster, at full width: however long, they
              never run past its edge. */}
          <div className="flex flex-col gap-1">
            {movie.originalTitle && movie.originalTitle !== movie.title ? (
              <p className="text-small text-ink-muted sm:text-body">{t("originalTitle", { title: movie.originalTitle })}</p>
            ) : null}
            <p className="text-small text-ink-muted sm:text-body">
              {movie.voteCount > 0 ? (
                <>
                  <span className="font-semibold whitespace-nowrap text-amber">
                    ★ {t("rating", { value: movie.voteAverage })}
                  </span>
                  <span className="sr-only"> {t("votes", { count: movie.voteCount })}</span>
                  {facts.length ? " · " : null}
                </>
              ) : null}
              {facts.map((fact, index) => (
                <span key={index}>
                  {index > 0 ? " · " : ""}
                  <span className={index < shortFacts.length ? "whitespace-nowrap" : undefined}>{fact}</span>
                </span>
              ))}
            </p>
          </div>
          {movie.tagline ? <p className="font-display text-lg italic text-ink-muted sm:text-xl">{movie.tagline}</p> : null}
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
          {/* When it ends if started now, who made it and where it belongs: small lines, one each. */}
          {movie.runtime || movie.directors.length || saga ? (
            <div className="flex flex-col gap-1.5 text-small">
              {movie.runtime ? <EndsAt runtime={movie.runtime} /> : null}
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
              {saga ? (
                // The saga said up top, linked to its films further down.
                <a href="#saga-title" className="self-start font-semibold text-ink">
                  {t("collection", { name: saga.name })}
                  {sagaPosition ? <span className="font-normal text-ink-muted"> · {t("sagaChapter", { position: sagaPosition, total: saga.parts.length })}</span> : null}
                </a>
              ) : null}
            </div>
          ) : null}
        </div>
        <div className="col-span-2 flex min-w-0 flex-col gap-6 md:col-span-1 md:col-start-2">
          {movie.trailer ? (
            <TrailerPlayer
              trailer={movie.trailer}
              title={movie.title}
              otherLanguage={
                movie.trailer.language && movie.trailer.language !== locale
                  ? t("trailerIn", { language: new Intl.DisplayNames([locale], { type: "language" }).of(movie.trailer.language) ?? movie.trailer.language })
                  : null
              }
            />
          ) : null}
          {/* Da vedere, Preferito, the vote, the user's lists and the shared ones: one group of controls with one look. */}
          <div className="flex flex-col gap-2">
            <MovieActions movieId={movie.id} title={movie.title} initial={states} loggedIn={session !== null} loginHref={login} />
            {session ? <MovieUserLists movieId={movie.id} /> : null}
            {session && isDatabaseConfigured() ? <MovieSharedLists movieId={movie.id} /> : null}
          </div>
          {movie.releases.length ? (
            // Facts, not controls: plain lines with a calendar mark, so they don't look like buttons.
            <ul className="flex flex-col gap-1 text-small text-ink-muted">
              {movie.releases.map((release) => (
                <li key={release.kind} className="flex items-center gap-2">
                  <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="shrink-0">
                    <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
                    <path d="M3.5 10h17M8 3v4M16 3v4" />
                  </svg>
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
          {/* A row of round photos that scrolls sideways, as on the film's poster credits. */}
          <ul
            aria-label={t("cast")}
            className="-mx-5 flex snap-x scroll-px-5 gap-3 overflow-x-auto px-5 pb-2 sm:-mx-8 sm:scroll-px-8 sm:px-8"
          >
            {movie.cast.map((person) => (
              <li key={person.id} className="w-24 shrink-0 snap-start">
                <Link href={`/person/${person.id}`} className="group flex flex-col items-center gap-2 text-center text-ink no-underline active:opacity-70">
                  <CastPhoto path={person.profilePath} name={person.name} />
                  <span className="text-small leading-snug font-semibold group-hover:underline">{person.name}</span>
                </Link>
                {person.role ? (
                  <p className="mt-0.5 line-clamp-2 text-center text-[0.75rem] leading-snug text-ink-muted">
                    {isSelf(person.role) ? t("asSelf", { gender: person.gender }) : person.role}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {saga ? (
        <section aria-labelledby="saga-title" className="flex scroll-mt-20 flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h2 id="saga-title" className="font-display text-h2 font-semibold">
              {t("sagaTitle")}
            </h2>
            <p className="text-ink-muted">{saga.name}</p>
          </div>
          <MovieRow label={saga.name}>
            {saga.parts.map((part) => (
              <MovieCard
                key={part.id}
                movie={part}
                note={part.id === movie.id ? t("sagaThis") : sagaSeen.has(part.id) ? `✓ ${t("sagaSeen")}` : undefined}
              />
            ))}
          </MovieRow>
        </section>
      ) : null}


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

function CastPhoto({ path, name }: { path: string | null; name: string }) {
  const src = tmdbImage(path, "w185");
  return (
    <span className="relative flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-raised ring-1 ring-border">
      {src ? (
        <FadeImage src={src} alt="" fill unoptimized sizes="80px" className="object-cover" />
      ) : (
        <span aria-hidden="true" className="font-display text-2xl text-ink-muted">
          {name.charAt(0)}
        </span>
      )}
    </span>
  );
}
