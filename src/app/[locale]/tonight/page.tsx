import type { Metadata } from "next";
import Form from "next/form";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { MovieCard, MovieGrid } from "@/components/movie-card";
import { TmdbProblem } from "@/components/tmdb-problem";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/lib/locales";
import { loadTogether, type Together } from "@/lib/db/together";
import { getPreferences } from "@/lib/preferences-server";
import type { Session } from "@/lib/session";
import { getSession } from "@/lib/session-server";
import { addSeen, drawPool, drawSources, eligible, newSeed, parseTonightQuery, pickRandom, suggest, timeChoices, type Reason, type TonightQuery } from "@/lib/tonight";
import { getDemoList, getListPage } from "@/lib/tmdb/account";
import { getMovieGenres } from "@/lib/tmdb/genres";
import { getPlatforms } from "@/lib/tmdb/providers";
import { getMovieSummaries } from "@/lib/tmdb/summaries";
import { getRandomPool, getTonightCandidates, tonightCandidateLimit, type TonightCandidate } from "@/lib/tmdb/tonight";
import type { MovieSummary } from "@/lib/tmdb/types";

export async function generateMetadata({ params }: PageProps<"/[locale]/tonight">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Tonight" });
  return { title: t("title") };
}

/**
 * The watchlist (first two pages), or the demo list without login (SPEC, "Con e senza login"); with
 * "Stasera insieme", the shared list's films (newest first, like the watchlist).
 */
async function loadSource(session: Session | null, together: Together | null, locale: Locale): Promise<{ movies: MovieSummary[]; demo: boolean }> {
  if (together) return { movies: await getMovieSummaries(together.list.movieIds.slice(0, tonightCandidateLimit), locale), demo: false };
  if (session) {
    const first = await getListPage(session, "watchlist", locale, 1);
    const second = first.totalPages > 1 ? await getListPage(session, "watchlist", locale, 2) : null;
    return { movies: [...first.movies, ...(second?.movies ?? [])], demo: false };
  }
  return { movies: (await getDemoList(locale))?.movies ?? [], demo: true };
}

type Draw = { movie: MovieSummary; from: "list" | "tmdb" | "all" | "together"; inList: boolean; count: number } | { movie: null };

export default async function TonightPage({ params, searchParams }: PageProps<"/[locale]/tonight">) {
  const { locale: rawLocale } = await params;
  const locale = rawLocale as Locale;
  setRequestLocale(locale);
  const { region, platforms: myPlatforms } = await getPreferences();
  const choices = await searchParams;
  const session = await getSession();
  const asked = parseTonightQuery(choices, myPlatforms.length > 0);
  // "Stasera insieme" (ADR-0008) is offered to whoever is in a shared list.
  const together = session ? await loadTogether(session, myPlatforms, asked.shared) : null;
  const isTogether = asked.source === "together" && together !== null;
  // Together, "Solo sulle piattaforme" means the ones everyone has.
  const platforms = isTogether ? together.platforms : myPlatforms;
  const parsed = parseTonightQuery(choices, platforms.length > 0);
  const query: TonightQuery = { ...parsed, source: parsed.source === "together" && !together ? "all" : parsed.source, shared: isTogether ? together.list.id : null };
  const t = await getTranslations("Tonight");
  const [genres, platformNames] = await Promise.all([
    getMovieGenres(locale).catch(() => []),
    isTogether && platforms.length ? getPlatforms(region, locale).catch(() => []) : [],
  ]);
  const commonNames = platformNames.filter((platform) => platforms.includes(platform.id)).map((platform) => platform.name);

  let source: { movies: MovieSummary[]; demo: boolean };
  let candidates: TonightCandidate[];
  try {
    source = await loadSource(session, isTogether ? together : null, locale);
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
    // "Solo la mia lista" draws from the list, and from TMDB only when the list has nothing that fits;
    // "Stasera insieme" only from the shared list.
    const tmdb = isTogether ? [] : query.source === "all" || !fromList.length ? await getRandomPool(query, platforms, region, locale, query.seed).catch(() => []) : [];
    const pool = drawPool(fromList, tmdb, query.seen);
    const picked = pickRandom(pool, query.seed);
    const from = isTogether ? "together" : query.source === "list" ? (fromList.length ? "list" : "tmdb") : "all";
    draw = picked ? { movie: picked.movie, inList: picked.inList, from, count: pool.length } : { movie: null };
  }

  // The films drawn so far, the one on screen included: "Un altro" and the button leave them out.
  const seen = draw?.movie ? addSeen(query.seen, draw.movie.id) : query.seen;
  const link = (next: Partial<TonightQuery>) => {
    const merged = { ...query, ...next };
    const search = new URLSearchParams({ time: merged.time });
    for (const genre of merged.genres) search.append("genre", String(genre));
    if (merged.theme) search.append("genre", merged.theme);
    if (platforms.length) search.set("mine", merged.mine ? "1" : "0");
    if (merged.round) search.set("round", String(merged.round));
    if (merged.source !== "all") search.set("source", merged.source);
    if (merged.seed) search.set("seed", String(merged.seed));
    if (merged.seen.length) search.set("seen", merged.seen.join(","));
    if (merged.shared) search.set("shared", merged.shared);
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
        {source.demo ? (
          <p className="rounded-card border border-pistachio bg-surface p-4 text-small">
            {t.rich("demoNotice", { link: (chunks) => <a href={`/api/auth/login?${new URLSearchParams({ locale, next: `/${locale}/tonight` })}`}>{chunks}</a> })}
          </p>
        ) : null}
      </div>

      {/* The key remounts the form after a link changes the choices: default values apply only on mount.
          Sending lands on the results (#results), so on a phone nobody has to scroll down to them. */}
      <Form
        id="choices"
        key={JSON.stringify({ ...query, seed: null, round: 0, seen: null })}
        action="#results"
        className="flex scroll-mt-4 flex-col gap-5 rounded-card border border-border bg-surface p-4 sm:p-5"
      >
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 font-semibold">{t("timeLegend")}</legend>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            {timeChoices.map((choice) => (
              <label key={choice} className="chip">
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
              <div className="flex flex-wrap gap-2">
                {genreChoices.map((choice) => (
                  <label key={choice.value} className="chip">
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
            {drawSources
              .filter((source) => source !== "together" || together)
              .map((source) => (
              <label key={source} className="chip">
                <input type="radio" name="source" value={source} defaultChecked={source === query.source} className="size-4 accent-[#b7c46a]" />
                {t(`source.${source}`)}
              </label>
            ))}
          </div>
        </fieldset>
        {together && together.lists.length > 1 ? (
          <div className="flex flex-col gap-2">
            <label htmlFor="shared" className="font-semibold">
              {t("sharedListLabel")}
            </label>
            <select id="shared" name="shared" defaultValue={together.list.id} className="min-h-11 rounded-control border border-border-strong bg-bg px-3 text-ink">
              {together.lists.map((list) => (
                <option key={list.id} value={list.id}>
                  {list.name}
                </option>
              ))}
            </select>
          </div>
        ) : null}
        {platforms.length ? (
          <label className="flex min-h-11 items-center gap-2">
            <input type="hidden" name="mine" value="0" />
            <input type="checkbox" name="mine" value="1" defaultChecked={query.mine} className="size-5 accent-[#b7c46a]" />
            {isTogether ? t("mineTogetherLabel", { platforms: commonNames.join(", "), count: commonNames.length }) : t("mineLabel")}
          </label>
        ) : null}
        {isTogether && together.withoutPlatforms.length ? (
          <p className="text-small text-ink-muted">{t("othersWithoutPlatforms", { names: together.withoutPlatforms.join(", "), count: together.withoutPlatforms.length })}</p>
        ) : isTogether && !platforms.length && myPlatforms.length ? (
          <p className="text-small text-ink-muted">{t("noCommonPlatforms")}</p>
        ) : null}
        {/* One button (user's request, 2026-12-13): it draws a film with the choices above and refreshes the
            suggestions with them. On a phone it stays on screen, just above the bottom navigation. */}
        <div className="sticky bottom-[calc(3.75rem+max(0.5rem,env(safe-area-inset-bottom)))] z-10 -mx-4 -mb-4 grid rounded-b-card border-t border-border bg-surface p-4 sm:static sm:m-0 sm:flex sm:border-0 sm:p-0">
          {/* A field, not the button's value: Form (client navigation) leaves out the button that sent it. */}
          <input type="hidden" name="seed" value={newSeed()} />
          {seen.length ? <input type="hidden" name="seen" value={seen.join(",")} /> : null}
          <button type="submit" className="btn btn-primary">
            {t("random")}
          </button>
        </div>
      </Form>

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
                  {draw.from === "together"
                    ? t("randomFromShared", { count: draw.count, list: together?.list.name ?? "" })
                    : draw.from === "list"
                    ? t("randomFromList", { count: draw.count })
                    : draw.from === "tmdb"
                      ? t("randomFromTmdb", { count: draw.count })
                      : t("randomFromAll", { count: draw.count })}
                  {draw.inList && !isTogether ? ` ${t("inList")}` : null}
                </p>
                <MovieGrid>
                  <MovieCard movie={draw.movie} />
                </MovieGrid>
              </>
            ) : (
              <p role="status">{isTogether ? t("randomNoneShared") : t("randomNone")}</p>
            )}
            <Link
              href={`${link({ seed: newSeed(), round: 0, seen })}#results`}
              className="btn btn-accent self-stretch sm:self-start"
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
                  <MovieCard key={candidate.id} movie={candidate.movie} note={<ReasonText reason={reason} runtime={candidate.runtime} query={query} together={isTogether} />} />
                ))}
              </MovieGrid>
              <p className="flex flex-wrap gap-6">
                <Link href={`${link({ round: query.round + 1, seed: null })}#results`}>{t("more")}</Link>
                {query.round > 0 ? <Link href={`${link({ round: 0, seed: null })}#results`}>{t("restart")}</Link> : null}
              </p>
            </>
          ) : (
            <div className="flex flex-col gap-2 rounded-card border border-border bg-surface p-5">
              <p>{query.round > 0 ? t("noMore") : isTogether ? t("noneShared", { time: query.time }) : t("none", { time: query.time })}</p>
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

async function ReasonText({ reason, runtime, query, together }: { reason: Reason; runtime: number | null; query: TonightQuery; together: boolean }) {
  const t = await getTranslations("Tonight");
  const movieT = await getTranslations("Movie");
  const duration = runtime ? movieT("runtime", { hours: Math.floor(runtime / 60), minutes: runtime % 60 }).trim() : t("unknownRuntime");
  if (reason.kind === "mine") return <>{t("reason.mine", { platform: reason.platform.name, duration, time: query.time })}</>;
  if (reason.kind === "cheap") return <>{t("reason.cheap", { kind: reason.offer.kind, platform: reason.offer.name, duration })}</>;
  return <>{together ? t("reason.oldestShared", { duration }) : t("reason.oldest", { duration })}</>;
}
