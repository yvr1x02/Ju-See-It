import type { Metadata } from "next";
import Form from "next/form";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { EmptyArt } from "@/components/empty-state";
import { FadeImage } from "@/components/fade-image";
import { MovieCard, MovieList, MovieListItem } from "@/components/movie-card";
import { MovieRow } from "@/components/movie-row";
import { RecentMovies } from "@/components/recent-movies";
import { PersonCard } from "@/components/person-card";
import { SearchInput } from "@/components/search-input";
import { TmdbProblem } from "@/components/tmdb-problem";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/lib/locales";
import { getPreferences } from "@/lib/preferences-server";
import { getSubscriptionProviders } from "@/lib/tmdb/movie";
import { decades, hasDiscoverFilters, parseSearchFilters, type SearchFilters } from "@/lib/search-filters";
import { discoverMovies, getThemeKeywordIds } from "@/lib/tmdb/discover";
import { getGenreStills, getTrending } from "@/lib/tmdb/discovery";
import { getMovieGenres } from "@/lib/tmdb/genres";
import { tmdbImage } from "@/lib/tmdb/images";
import { getDirectedMovieIds } from "@/lib/tmdb/person";
import { getPlatforms } from "@/lib/tmdb/providers";
import { findPerson, searchMulti } from "@/lib/tmdb/search";
import type { MovieSummary, PersonSummary } from "@/lib/tmdb/types";

export async function generateMetadata({ params }: PageProps<"/[locale]/search">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Search" });
  return { title: t("title") };
}

type Outcome =
  | { kind: "empty" }
  | { kind: "title"; movies: MovieSummary[]; people: PersonSummary[] }
  | { kind: "filters"; movies: MovieSummary[]; director: PersonSummary | null; actor: PersonSummary | null; missing: string[] }
  | { kind: "problem"; error: unknown };

async function search(filters: SearchFilters, locale: Locale, region: string): Promise<Outcome> {
  try {
    if (hasDiscoverFilters(filters)) {
      const [director, actor, keywords] = await Promise.all([
        filters.director ? findPerson(filters.director, "Directing", locale) : null,
        filters.actor ? findPerson(filters.actor, "Acting", locale) : null,
        filters.theme ? getThemeKeywordIds(filters.theme) : undefined,
      ]);
      const missing = [
        ...(filters.director && !director ? [filters.director] : []),
        ...(filters.actor && !actor ? [filters.actor] : []),
      ];
      if (missing.length) return { kind: "filters", movies: [], director, actor, missing };
      const [{ movies }, directed] = await Promise.all([
        discoverMovies(
          {
            directorId: director?.id,
            actorId: actor?.id,
            genre: filters.genre,
            keywords,
            decade: filters.decade,
            platforms: filters.platforms,
            region,
          },
          locale,
        ),
        director ? getDirectedMovieIds(director.id, locale) : null,
      ]);
      // `with_crew` matches any crew job: keep only the movies the person directed (SPEC, section 2).
      return { kind: "filters", movies: directed ? movies.filter((movie) => directed.has(movie.id)) : movies, director, actor, missing };
    }
    if (filters.q.length >= 2) return { kind: "title", ...(await searchMulti(filters.q, locale)) };
    return { kind: "empty" };
  } catch (error) {
    return { kind: "problem", error };
  }
}

export default async function SearchPage({ params, searchParams }: PageProps<"/[locale]/search">) {
  const { locale: rawLocale } = await params;
  const locale = rawLocale as Locale;
  setRequestLocale(locale);
  const filters = parseSearchFilters(await searchParams);
  const { region, platforms: mine } = await getPreferences();
  const t = await getTranslations("Search");

  const [outcome, genres, regionPlatforms] = await Promise.all([
    search(filters, locale, region),
    getMovieGenres(locale).catch(() => []),
    getPlatforms(region, locale).catch(() => []),
  ]);
  // The user's platforms first, then the country's most common ones.
  const platformChoices = [
    ...regionPlatforms.filter((platform) => mine.includes(platform.id)),
    ...regionPlatforms.filter((platform) => !mine.includes(platform.id)).slice(0, Math.max(0, 10 - mine.length)),
  ];
  const usingFilters = hasDiscoverFilters(filters);
  // TMDB's genres plus "Psicologico", which is searched by keywords, in alphabetical order.
  const genreChoices = [
    ...genres.map((genre) => ({ value: String(genre.id), name: genre.name })),
    { value: "psychological", name: t("psychological") },
  ].sort((a, b) => a.name.localeCompare(b.name, locale));
  const activeFilters = [filters.director, filters.actor, filters.genre ?? filters.theme, filters.decade].filter(Boolean).length + filters.platforms.length;

  return (
    <div className="flex flex-col gap-7 max-sm:-mt-4 sm:gap-8">
      {/* On the phone the page starts with the search field, without the header (site-header.tsx). */}
      <h1 className="font-display text-h1 font-bold max-sm:sr-only">{t("title")}</h1>

      {/* The key remounts the filters when a link changes them, but not while typing: the bar keeps focus. */}
      <Form key={JSON.stringify({ ...filters, q: "" })} action="" role="search" className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 sm:flex sm:flex-col sm:gap-3">
        <div className="flex gap-2">
          <SearchInput defaultValue={filters.q} label={t("query")} placeholder={t("queryHint")} />
          <button type="submit" className="btn btn-primary min-h-12 shrink-0 max-sm:hidden">
            {t("submit")}
          </button>
        </div>

        {/* Filters stay folded until needed; they open by themselves when the address already uses them.
            On the phone, folded they are only an icon beside the field; open, a panel below it. */}
        <details open={usingFilters} className="group rounded-control border border-border-strong bg-surface open:col-span-2 sm:rounded-card sm:border-border">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 font-semibold max-sm:group-not-open:size-12 max-sm:group-not-open:justify-center max-sm:group-not-open:px-0 [&::-webkit-details-marker]:hidden">
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="sm:hidden">
              <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
              <circle cx="16" cy="7" r="2" />
              <circle cx="10" cy="17" r="2" />
            </svg>
            <span aria-hidden="true" className="inline-block transition-transform group-open:rotate-90 max-sm:hidden">
              ›
            </span>
            <span className="max-sm:group-not-open:sr-only">{t("filters")}</span>
            {activeFilters ? <span className="font-normal text-pistachio">({t("filtersActive", { count: activeFilters })})</span> : null}
          </summary>
          <fieldset className="flex flex-col gap-4 border-t border-border p-4">
            <legend className="sr-only">{t("filters")}</legend>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="flex flex-col gap-2">
                <label htmlFor="director">{t("director")}</label>
                <input id="director" name="director" defaultValue={filters.director} className="min-h-11 rounded-control border border-border-strong bg-bg px-3 text-ink" />
              </div>
              <div className="flex flex-col gap-2">
                <label htmlFor="actor">{t("actor")}</label>
                <input id="actor" name="actor" defaultValue={filters.actor} className="min-h-11 rounded-control border border-border-strong bg-bg px-3 text-ink" />
              </div>
              <div className="flex flex-col gap-2">
                <label htmlFor="genre">{t("genre")}</label>
                <select id="genre" name="genre" defaultValue={filters.theme ?? filters.genre ?? ""} className="min-h-11 rounded-control border border-border-strong bg-bg px-3 text-ink">
                  <option value="">{t("any")}</option>
                  {genreChoices.map((choice) => (
                    <option key={choice.value} value={choice.value}>
                      {choice.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-2">
                <label htmlFor="decade">{t("decade")}</label>
                <select id="decade" name="decade" defaultValue={filters.decade ?? ""} className="min-h-11 rounded-control border border-border-strong bg-bg px-3 text-ink">
                  <option value="">{t("any")}</option>
                  {decades.map((decade) => (
                    <option key={decade} value={decade}>
                      {t("decadeOption", { decade: String(decade) })}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {platformChoices.length ? (
              <fieldset>
                <legend className="mb-2">{t("availableOn")}</legend>
                <div className="flex flex-wrap gap-2">
                  {platformChoices.map((platform) => (
                    <label key={platform.id} className="chip">
                      <input type="checkbox" name="platform" value={platform.id} defaultChecked={filters.platforms.includes(platform.id)} className="size-4 accent-[#b7c46a]" />
                      {platform.name}
                      {mine.includes(platform.id) ? <span className="sr-only"> {t("yours")}</span> : null}
                    </label>
                  ))}
                </div>
              </fieldset>
            ) : null}
            <div className="flex flex-wrap items-center gap-4">
              <button type="submit" className="btn btn-primary px-6">
                {t("applyFilters")}
              </button>
              {filters.q || usingFilters ? <Link href="/search">{t("reset")}</Link> : null}
            </div>
          </fieldset>
        </details>
      </Form>

      {outcome.kind === "empty" ? (
        <Browse genres={genreChoices} locale={locale} />
      ) : (
        <section aria-labelledby="results-title" className="flex flex-col gap-6">
          <h2 id="results-title" className="font-display text-h2 font-semibold">
            {t("results")}
          </h2>
          <Results outcome={outcome} filters={filters} region={region} mine={mine} />
        </section>
      )}
    </div>
  );
}

/** Before any search (2026-12-23): what was just opened, the week's films and the genres, which were in the Home. */
async function Browse({ genres, locale }: { genres: { value: string; name: string }[]; locale: Locale }) {
  const t = await getTranslations("Search");
  // Both are extras: without them the genres are still there.
  const [trending, stills] = await Promise.all([getTrending(locale).catch(() => []), getGenreStills(locale).catch(() => new Map<number, string>())]);
  return (
    <>
      <RecentMovies />
      {trending.length ? (
        <section aria-labelledby="trending-title" className="flex flex-col gap-4">
          <h2 id="trending-title" className="font-display text-h2 font-semibold">
            {t("trending")}
          </h2>
          <MovieRow compact label={t("trending")}>
            {trending.slice(0, 10).map((movie) => (
              <MovieCard key={movie.id} movie={movie} compact />
            ))}
          </MovieRow>
        </section>
      ) : null}
      <section aria-labelledby="genres-title" className="flex flex-col gap-4">
        <h2 id="genres-title" className="font-display text-h2 font-semibold">
          {t("genresTitle")}
        </h2>
        <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {genres.map((genre) => {
            const still = tmdbImage(stills.get(Number(genre.value)) ?? null, "w300");
            return (
              <li key={genre.value}>
                <Link
                  href={`/search?genre=${genre.value}`}
                  className="relative isolate flex min-h-20 items-end overflow-hidden rounded-xl bg-raised p-3 font-display text-[clamp(0.9375rem,4.6vw,1.125rem)] leading-tight font-semibold text-ink no-underline transition-opacity hover:underline active:opacity-70"
                >
                  {still ? <FadeImage src={still} alt="" fill unoptimized sizes="50vw" className="-z-20 object-cover" /> : null}
                  <span aria-hidden="true" className={`absolute inset-0 -z-10 ${still ? "bg-bg/60" : "bg-gradient-to-br from-plum to-crimson"}`} />
                  {genre.name}
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}

/** How many results show where they stream: one request each, in the shared 6-hour cache (ADR-0003). */
const platformsLimit = 12;

async function Results({ outcome, filters, region, mine }: { outcome: Outcome; filters: SearchFilters; region: string; mine: number[] }) {
  const t = await getTranslations("Search");
  if (outcome.kind === "problem") return <TmdbProblem error={outcome.error} />;
  if (outcome.kind === "empty") return null;
  // Where each of the first results streams; a failure just leaves that line out.
  const platformsOf = await Promise.all(
    outcome.movies.map((movie, index) => (index < platformsLimit ? getSubscriptionProviders(movie.id, region).catch(() => []) : [])),
  );

  if (outcome.kind === "title") {
    const total = outcome.movies.length + outcome.people.length;
    return (
      <>
        <p role="status" className="text-ink-muted">
          {total ? t("titleCount", { query: filters.q, count: total }) : t("noResults", { query: filters.q })}
        </p>
        {total ? null : <EmptyArt className="mx-auto" />}
        {outcome.movies.length ? (
          <div className="flex flex-col gap-3">
            <h3 className="font-display text-xl font-semibold">{t("movies")}</h3>
            <MovieList>
              {outcome.movies.map((movie, index) => (
                <MovieListItem key={movie.id} movie={movie} platforms={platformsOf[index]} mine={mine} />
              ))}
            </MovieList>
          </div>
        ) : null}
        {outcome.people.length ? (
          <div className="flex flex-col gap-3">
            <h3 className="font-display text-xl font-semibold">{t("people")}</h3>
            <ul className="grid grid-cols-3 gap-4 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
              {outcome.people.map((person) => (
                <PersonCard key={person.id} person={person} />
              ))}
            </ul>
          </div>
        ) : null}
      </>
    );
  }

  return (
    <>
      {filters.q ? <p className="text-small text-ink-muted">{t("queryIgnored")}</p> : null}
      {outcome.missing.length ? (
        <p role="status" className="text-ink-muted">
          {t("personNotFound", { names: outcome.missing.join(", ") })}
        </p>
      ) : (
        <>
          <p role="status" className="text-ink-muted">
            {outcome.director || outcome.actor
              ? t.rich("filtersWithPeople", {
                  count: outcome.movies.length,
                  director: outcome.director?.name ?? "",
                  actor: outcome.actor?.name ?? "",
                  hasDirector: outcome.director ? "yes" : "no",
                  hasActor: outcome.actor ? "yes" : "no",
                })
              : t("filtersCount", { count: outcome.movies.length })}
          </p>
          {outcome.movies.length ? null : <EmptyArt className="mx-auto" />}
          {outcome.movies.length ? (
            <MovieList>
              {outcome.movies.map((movie, index) => (
                <MovieListItem key={movie.id} movie={movie} platforms={platformsOf[index]} mine={mine} />
              ))}
            </MovieList>
          ) : null}
        </>
      )}
    </>
  );
}
