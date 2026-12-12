import "server-only";
import { splitCredits, type CreditMovie, genderOf, type Gender } from "@/lib/filmography";
import { tmdbLanguage, type Locale } from "@/lib/locales";
import { cacheFor, tmdbClient, TmdbNotFoundError, unwrap } from "./client";

export type PersonDetails = {
  id: number;
  name: string;
  profilePath: string | null;
  department: string | null;
  gender: Gender;
  biography: string;
  biographyLanguage: string | null;
  birthday: string | null;
  deathday: string | null;
  placeOfBirth: string | null;
  directing: CreditMovie[];
  acting: CreditMovie[];
};

export async function getPerson(id: number, locale: Locale): Promise<PersonDetails> {
  const language = tmdbLanguage[locale];
  const client = tmdbClient(cacheFor.sevenDays);
  const path = { person_id: id };
  const [person, credits] = await Promise.all([
    client.GET("/3/person/{person_id}", { params: { path, query: { language } } }).then((r) => unwrap(r, "la persona")),
    client.GET("/3/person/{person_id}/movie_credits", { params: { path, query: { language } } }).then((r) => unwrap(r, "i film della persona")),
  ]);
  if (person.adult || typeof person.id !== "number") throw new TmdbNotFoundError("la persona");

  let biography = person.biography?.trim() ?? "";
  let biographyLanguage: string | null = null;
  if (!biography && locale !== "en") {
    const english = await client.GET("/3/person/{person_id}", { params: { path, query: { language: "en-US" } } });
    biography = english.data?.biography?.trim() ?? "";
    if (biography) biographyLanguage = "en";
  }

  return {
    id: person.id,
    name: person.name ?? "",
    profilePath: person.profile_path ?? null,
    department: person.known_for_department ?? null,
    gender: genderOf(person.gender),
    biography,
    biographyLanguage,
    birthday: person.birthday || null,
    deathday: typeof person.deathday === "string" && person.deathday ? person.deathday : null,
    placeOfBirth: person.place_of_birth || null,
    ...splitCredits(credits),
  };
}

/** Ids of the movies a person directed: narrows TMDB's `with_crew`, which matches any crew job. */
export async function getDirectedMovieIds(id: number, locale: Locale): Promise<Set<number>> {
  const credits = unwrap(
    await tmdbClient(cacheFor.sevenDays).GET("/3/person/{person_id}/movie_credits", {
      params: { path: { person_id: id }, query: { language: tmdbLanguage[locale] } },
    }),
    "i film della persona",
  );
  return new Set(splitCredits(credits).directing.map((movie) => movie.id));
}
