import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { MovieCard, MovieGrid } from "@/components/movie-card";
import { FadeImage } from "@/components/fade-image";
import { ImageViewer } from "@/components/image-viewer";
import { Poster } from "@/components/poster";
import { tmdbImage } from "@/lib/tmdb/images";
import { TmdbProblem } from "@/components/tmdb-problem";
import { Link } from "@/i18n/navigation";
import { isUpcoming, sortFilmography, type CreditMovie, type FilmographySort, type Role, isSelf } from "@/lib/filmography";
import type { Locale } from "@/lib/locales";
import { getPreferences } from "@/lib/preferences-server";
import { TmdbNotFoundError } from "@/lib/tmdb/client";
import { getSubscriptionProviders } from "@/lib/tmdb/movie";
import { getPerson, type PersonDetails } from "@/lib/tmdb/person";

/** The "only on my platforms" filter asks TMDB once per movie: only for this many (SPEC, section 5). */
const platformCheckLimit = 20;

function personId(raw: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) notFound();
  return id;
}

function one(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export async function generateMetadata({ params }: PageProps<"/[locale]/person/[id]">): Promise<Metadata> {
  const { locale, id } = await params;
  try {
    return { title: (await getPerson(personId(id), locale as Locale)).name };
  } catch {
    return {};
  }
}

async function onlyMine(movies: CreditMovie[], platforms: number[], region: string): Promise<CreditMovie[]> {
  const owned = new Set(platforms);
  const checked = movies.slice(0, platformCheckLimit);
  const providers = await Promise.all(checked.map((movie) => getSubscriptionProviders(movie.id, region).catch(() => [])));
  return checked.filter((_, index) => providers[index].some((provider) => owned.has(provider.id)));
}

export default async function PersonPage({ params, searchParams }: PageProps<"/[locale]/person/[id]">) {
  const { locale: rawLocale, id: rawId } = await params;
  const locale = rawLocale as Locale;
  setRequestLocale(locale);
  const id = personId(rawId);
  const query = await searchParams;

  let person: PersonDetails;
  try {
    person = await getPerson(id, locale);
  } catch (error) {
    if (error instanceof TmdbNotFoundError) notFound();
    return <TmdbProblem error={error} />;
  }

  const t = await getTranslations("Person");
  const format = await getFormatter();
  const { region, platforms } = await getPreferences();
  const defaultRole: Role = person.department === "Directing" && person.directing.length ? "directing" : "acting";
  const role: Role = one(query.role) === "directing" ? "directing" : one(query.role) === "acting" ? "acting" : defaultRole;
  const sort: FilmographySort = one(query.sort) === "rating" ? "rating" : "year";
  const mine = one(query.mine) === "1" && platforms.length > 0;
  const today = new Date().toISOString().slice(0, 10);

  const sorted = sortFilmography(role === "directing" ? person.directing : person.acting, sort, today);
  const shown = mine ? await onlyMine(sorted, platforms, region) : sorted;
  const day = (date: string) => format.dateTime(new Date(`${date}T00:00:00Z`), { dateStyle: "long", timeZone: "UTC" });
  const link = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams({ role, sort, ...(mine ? { mine: "1" } : {}) });
    for (const [key, value] of Object.entries(changes)) {
      if (value === null) next.delete(key);
      else next.set(key, value);
    }
    return `/person/${person.id}?${next}`;
  };

  const tabs: { role: Role; count: number }[] = [
    { role: "directing", count: person.directing.length },
    { role: "acting", count: person.acting.length },
  ];

  const photo = tmdbImage(person.profilePath, "h632");

  return (
    <article className="relative isolate flex flex-col gap-10">
      {/* The person's own photo, enlarged and blurred, behind the top of the page: the same opening as a film's page. */}
      {photo ? (
        <div aria-hidden="true" className="absolute inset-x-[-1.25rem] -top-8 -z-10 h-80 overflow-hidden sm:inset-x-[-2rem] sm:-top-10 sm:h-[26rem]">
          <FadeImage src={photo} alt="" fill unoptimized sizes="100vw" className="scale-125 object-cover object-[50%_25%] opacity-60 blur-2xl" />
          <div className="absolute inset-0 bg-gradient-to-b from-bg/10 via-bg/50 to-bg" />
        </div>
      ) : null}
      <div className="flex flex-col items-center gap-5 pt-2 text-center md:flex-row md:items-end md:text-left">
        <div className="w-44 shrink-0 sm:w-52">
          {person.profilePath ? (
            <ImageViewer
              images={[{ src: tmdbImage(person.profilePath, "original")!, alt: t("photoOf", { name: person.name }), width: 1000, height: 1500 }]}
              label={t("photoOf", { name: person.name })}
            >
              <Poster
                path={person.profilePath}
                size="h632"
                alt={t("photoOf", { name: person.name })}
                kind="profile"
                priority
                className="shadow-[0_12px_32px_rgb(0_0_0/0.6)] ring-1 ring-border"
              />
            </ImageViewer>
          ) : (
            <Poster
              path={person.profilePath}
              size="h632"
              alt={t("photoOf", { name: person.name })}
              kind="profile"
              priority
              className="shadow-[0_12px_32px_rgb(0_0_0/0.6)] ring-1 ring-border"
            />
          )}
        </div>
        <div className="flex min-w-0 max-w-3xl flex-col items-center gap-3 md:items-start">
          <h1 className="font-display text-h1 font-bold">{person.name}</h1>
          {person.department ? <p className="text-ink-muted">{t("department", { department: person.department })}</p> : null}
          {person.birthday ? (
            <p className="text-small text-ink-muted">
              {person.deathday
                ? t("lived", { born: day(person.birthday), died: day(person.deathday) })
                : person.placeOfBirth
                  ? t("bornIn", { date: day(person.birthday), place: person.placeOfBirth })
                  : t("born", { date: day(person.birthday) })}
            </p>
          ) : null}
          {person.biography ? (
            <div className="flex flex-col gap-2 text-left">
              {person.biographyLanguage === "en" ? <p className="text-small text-ink-muted">{t("biographyInEnglish")}</p> : null}
              <p lang={person.biographyLanguage ?? undefined} className="line-clamp-[12] whitespace-pre-line">
                {person.biography}
              </p>
            </div>
          ) : null}
        </div>
      </div>

      <section aria-labelledby="filmography-title" className="flex flex-col gap-5">
        <h2 id="filmography-title" className="font-display text-h2 font-semibold">
          {t("filmography")}
        </h2>
        <nav aria-label={t("roles")} className="flex flex-wrap gap-2">
          {tabs.map((tab) => (
            <Link
              key={tab.role}
              href={link({ role: tab.role })}
              aria-current={tab.role === role ? "page" : undefined}
              className="chip"
            >
              {t(`role.${tab.role}`, { count: tab.count })}
            </Link>
          ))}
        </nav>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-small">
          <p>
            {t("sortBy")}{" "}
            {(["year", "rating"] as const).map((option, index) => (
              <span key={option}>
                {index > 0 ? " · " : ""}
                {option === sort ? (
                  <strong aria-current="true">{t(`sort.${option}`)}</strong>
                ) : (
                  <Link href={link({ sort: option })}>{t(`sort.${option}`)}</Link>
                )}
              </span>
            ))}
          </p>
          {platforms.length ? (
            <Link href={link({ mine: mine ? null : "1" })} className="font-semibold">
              {mine ? t("showAll") : t("onlyMine")}
            </Link>
          ) : (
            <Link href="/settings">{t("choosePlatforms")}</Link>
          )}
        </div>
        {mine ? <p className="text-small text-ink-muted">{t("onlyMineLimit", { count: platformCheckLimit })}</p> : null}
        <p role="status" className="sr-only">
          {t("shown", { count: shown.length })}
        </p>
        {shown.length ? (
          <MovieGrid>
            {shown.map((movie) => (
              <MovieCard
                key={movie.id}
                movie={movie}
                note={
                  isUpcoming(movie, today)
                    ? t("upcoming")
                    : role === "acting" && movie.character
                      ? isSelf(movie.character)
                        ? t("asSelf", { gender: person.gender })
                        : t("asCharacter", { character: movie.character })
                      : undefined
                }
              />
            ))}
          </MovieGrid>
        ) : (
          <p className="text-ink-muted">{mine ? t("noneMine") : t("none")}</p>
        )}
      </section>
    </article>
  );
}
