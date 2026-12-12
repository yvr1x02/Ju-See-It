import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { MovieCard, MovieGrid } from "@/components/movie-card";
import { TmdbProblem } from "@/components/tmdb-problem";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/lib/locales";
import { getPreferences } from "@/lib/preferences-server";
import { getSession } from "@/lib/session-server";
import { drawPool, drawSources, eligible, newSeed, parseTonightQuery, pickRandom, suggest, timeChoices, type Reason, type TonightQuery } from "@/lib/tonight";
import { getDemoList, getListPage } from "@/lib/tmdb/account";
import { getMovieGenres } from "@/lib/tmdb/genres";
import { getRandomPool, getTonightCandidates, type TonightCandidate } from "@/lib/tmdb/tonight";
import type { MovieSummary } from "@/lib/tmdb/types";

export async function generateMetadata({ params }: PageProps<"/[locale]/tonight">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Tonight" });
  return { title: t("title") };
}

/** The watchlist (first two pages), or the demo list without login (SPEC, "Con e senza login"). */
async function loadSource(locale: Locale): Promise<{ movies: MovieSummary[]; demo: boolean }> {
  const session = await getSession();
  if (session) {
    const first = await getListPage(session, "watchlist", locale, 1);
    const second = first.totalPages > 1 ? await getListPage(session, "watchlist", locale, 2) : null;
    return { movies: [...first.movies, ...(second?.movies ?? [])], demo: false };
  }
  return { movies: (await getDemoList(locale))?.movies ?? [], demo: true };
}

type Draw = { movie: MovieSummary; from: "list" | "tmdb" | "all"; inList: boolean; count: number } | { movie: null };

export default async function TonightPage({ params, searchParams }: PageProps<"/[locale]/tonight">) {
  const { locale: rawLocale } = await params;
  const locale = rawLocale as Locale;
  setRequestLocale(locale);
  const { region, platforms } = await getPreferences();
  const query = parseTonightQuery(await searchParams, platforms.length > 0);
  const t = await getTranslations("Tonight");
  const genres = await getMovieGenres(locale).catch(() => []);

  let source: { movies: MovieSummary[]; demo: boolean };
  let candidates: TonightCandidate[];
  try {
    source = await loadSource(locale);
    candidates = await getTonightCandidates(source.movies, region, locale);
  } catch (error) {
    return (
      <div className="flex flex-col gap-6">
        <h1 className="font-display text-h1 font-bold">{t("title")}</h1>
        <TmdbProblem error={error} />
      </div>
    );
  }

  const suggestions = suggest(candidates, query, platforms);
  let draw: Draw | null = null;
  if (query.seed !== null) {
    const fromList = eligible(candidates, query, platforms).map((candidate) => candidate.movie);
    // "Solo la mia lista" draws from the list, and from TMDB only when the list has nothing that fits.
    const tmdb = query.source === "all" || !fromList.length ? await getRandomPool(query, platforms, region, locale, query.seed).catch(() => []) : [];
    const pool = drawPool(fromList, tmdb, query.skip);
    const picked = pickRandom(pool, query.seed);
    const from = query.source === "list" ? (fromList.length ? "list" : "tmdb") : "all";
    draw = picked ? { movie: picked.movie, inList: picked.inList, from, count: pool.length } : { movie: null };
  }

  const link = (next: Partial<TonightQuery>) => {
    const merged = { ...query, ...next };
    const search = new URLSearchParams({ time: merged.time });
    for (const genre of merged.genres) search.append("genre", String(genre));
    if (merged.theme) search.append("genre", merged.theme);
    if (platforms.length) search.set("mine", merged.mine ? "1" : "0");
    if (merged.round) search.set("round", String(merged.round));
    if (merged.source !== "all") search.set("source", merged.source);
    if (merged.seed) search.set("seed", String(merged.seed));
    if (merged.seed && merged.skip) search.set("skip", String(merged.skip));
    return `/tonight?${search}`;
  };
  // TMDB's genres plus "Psicologico" (keywords), in alphabetical order, as in the search.
  const genreChoices = [
    ...genres.map((genre) => ({ value: String(genre.id), name: genre.name, checked: query.genres.includes(genre.id) })),
    { value: "psychological", name: t("psychological"), checked: query.theme === "psychological" },
  ].sort((a, b) => a.name.localeCompare(b.name, locale));
  const chosenGenres = query.genres.length + (query.theme ? 1 : 0);
  const longer = timeChoices[timeChoices.indexOf(query.time) + 1];

  return (
    <div className="flex flex-col gap-8">
      <div className="flex max-w-3xl flex-col gap-3">
        <h1 className="font-display text-h1 font-bold">{t("title")}</h1>
        <p className="hidden text-ink-muted sm:block">{t("intro")}</p>
        {source.demo ? (
          <p className="rounded-card border border-pistachio bg-surface p-4 text-small">
            {t.rich("demoNotice", { link: (chunks) => <a href={`/api/auth/login?${new URLSearchParams({ locale, next: `/${locale}/tonight` })}`}>{chunks}</a> })}
          </p>
        ) : null}
      </div>

      {/* The key remounts the form after a link changes the choices: default values apply only on mount.
          Sending lands on the results (#results), so on a phone nobody has to scroll down to them. */}
      <form
        id="choices"
        key={JSON.stringify({ ...query, seed: null, round: 0, skip: null })}
        action="#results"
        method="get"
        className="flex scroll-mt-4 flex-col gap-5 rounded-card border border-border bg-surface p-4 sm:p-5"
      >
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 font-semibold">{t("timeLegend")}</legend>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            {timeChoices.map((choice) => (
              <label key={choice} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-border px-4 text-small has-[:checked]:border-pistachio has-[:checked]:bg-raised">
                <input type="radio" name="time" value={choice} defaultChecked={choice === query.time} className="size-4 accent-[#b7c46a]" />
                {t(`time.${choice}`)}
              </label>
            ))}
          </div>
        </fieldset>
        {genres.length ? (
          // Genres fold away like the search filters: the time and the buttons stay in view.
          <details open={chosenGenres > 0} className="group rounded-control border border-border">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 font-semibold [&::-webkit-details-marker]:hidden">
              <span aria-hidden="true" className="inline-block transition-transform group-open:rotate-90">
                ›
              </span>
              {t("genresLegend")}
              <span className="font-normal text-pistachio">({chosenGenres ? t("genresChosen", { count: chosenGenres }) : t("genresAll")})</span>
            </summary>
            <fieldset className="flex flex-col gap-2 border-t border-border p-4">
              <legend className="sr-only">{t("genresLegend")}</legend>
              <p className="text-small text-ink-muted">{t("genresHint")}</p>
              <div className="flex flex-wrap gap-2">
                {genreChoices.map((choice) => (
                  <label key={choice.value} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-border px-4 text-small has-[:checked]:border-pistachio has-[:checked]:bg-raised">
                    <input type="checkbox" name="genre" value={choice.value} defaultChecked={choice.checked} className="size-4 accent-[#b7c46a]" />
                    {choice.name}
                  </label>
                ))}
              </div>
            </fieldset>
          </details>
        ) : null}
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 font-semibold">{t("sourceLegend")}</legend>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            {drawSources.map((source) => (
              <label key={source} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-border px-4 text-small has-[:checked]:border-pistachio has-[:checked]:bg-raised">
                <input type="radio" name="source" value={source} defaultChecked={source === query.source} className="size-4 accent-[#b7c46a]" />
                {t(`source.${source}`)}
              </label>
            ))}
          </div>
        </fieldset>
        {platforms.length ? (
          <label className="flex min-h-11 items-center gap-2">
            <input type="hidden" name="mine" value="0" />
            <input type="checkbox" name="mine" value="1" defaultChecked={query.mine} className="size-5 accent-[#b7c46a]" />
            {t("mineLabel")}
          </label>
        ) : null}
        {/* On a phone the two buttons stay on screen, just above the bottom navigation. */}
        <div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-10 -mx-4 -mb-4 grid grid-cols-2 gap-3 rounded-b-card border-t border-border bg-surface p-4 sm:static sm:m-0 sm:flex sm:flex-wrap sm:border-0 sm:p-0">
          <button type="submit" className="min-h-11 rounded-control bg-wine px-5 font-semibold text-white hover:brightness-110">
            {t("submit")}
          </button>
          <button type="submit" name="seed" value={newSeed()} className="min-h-11 rounded-control bg-rust px-5 font-semibold text-white hover:brightness-110">
            {t("random")}
          </button>
        </div>
      </form>

      <div id="results" className="flex scroll-mt-4 flex-col gap-8">
        <a href="#choices" className="self-start text-small sm:hidden">
          {t("changeChoices")}
        </a>
        {draw ? (
          <section aria-labelledby="draw-title" className="flex flex-col gap-4 rounded-card border border-amber bg-surface p-5">
            <h2 id="draw-title" className="font-display text-h2 font-semibold">
              {t("randomTitle")}
            </h2>
            {draw.movie ? (
              <>
                <p role="status" className="text-ink-muted">
                  {draw.from === "list"
                    ? t("randomFromList", { count: draw.count })
                    : draw.from === "tmdb"
                      ? t("randomFromTmdb", { count: draw.count })
                      : t("randomFromAll", { count: draw.count })}
                  {draw.inList ? ` ${t("inList")}` : null}
                </p>
                <MovieGrid>
                  <MovieCard movie={draw.movie} />
                </MovieGrid>
              </>
            ) : (
              <p role="status">{t("randomNone")}</p>
            )}
            <Link
              href={`${link({ seed: newSeed(), round: 0, skip: draw.movie?.id ?? null })}#results`}
              className="flex min-h-11 items-center justify-center self-stretch rounded-control bg-rust px-5 font-semibold text-white no-underline hover:brightness-110 sm:self-start"
            >
              {t("another")}
            </Link>
          </section>
        ) : null}

        <section aria-labelledby="suggestions-title" className="flex flex-col gap-4">
          <h2 id="suggestions-title" className="font-display text-h2 font-semibold">
            {t("suggestionsTitle", { time: query.time })}
          </h2>
          {suggestions.length ? (
            <>
              <MovieGrid>
                {suggestions.map(({ candidate, reason }) => (
                  <MovieCard key={candidate.id} movie={candidate.movie} note={<ReasonText reason={reason} runtime={candidate.runtime} query={query} />} />
                ))}
              </MovieGrid>
              <p className="flex flex-wrap gap-6">
                <Link href={`${link({ round: query.round + 1, seed: null })}#results`}>{t("more")}</Link>
                {query.round > 0 ? <Link href={`${link({ round: 0, seed: null })}#results`}>{t("restart")}</Link> : null}
              </p>
            </>
          ) : (
            <div className="flex flex-col gap-2 rounded-card border border-border bg-surface p-5">
              <p>{query.round > 0 ? t("noMore") : t("none", { time: query.time })}</p>
              <p className="flex flex-wrap gap-6">
                {query.round > 0 ? <Link href={`${link({ round: 0, seed: null })}#results`}>{t("restart")}</Link> : null}
                {longer && query.round === 0 ? <Link href={`${link({ time: longer, round: 0, seed: null })}#results`}>{t("tryLonger", { time: longer })}</Link> : null}
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

async function ReasonText({ reason, runtime, query }: { reason: Reason; runtime: number | null; query: TonightQuery }) {
  const t = await getTranslations("Tonight");
  const movieT = await getTranslations("Movie");
  const duration = runtime ? movieT("runtime", { hours: Math.floor(runtime / 60), minutes: runtime % 60 }).trim() : t("unknownRuntime");
  if (reason.kind === "mine") return <>{t("reason.mine", { platform: reason.platform.name, duration, time: query.time })}</>;
  if (reason.kind === "cheap") return <>{t("reason.cheap", { kind: reason.offer.kind, platform: reason.offer.name, duration })}</>;
  return <>{t("reason.oldest", { duration })}</>;
}
