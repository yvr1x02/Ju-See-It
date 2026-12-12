import "server-only";
import { tmdbLanguage, type Locale } from "@/lib/locales";
import { cacheFor, tmdbClient, unwrap } from "./client";
import { compact, toMovieSummary, toPersonSummary, type MovieSummary, type PersonSummary } from "./types";

export type SearchResults = { movies: MovieSummary[]; people: PersonSummary[]; totalPages: number };

type RawMulti = {
  media_type?: string;
  id?: number;
  title?: string;
  name?: string;
  poster_path?: string | null;
  profile_path?: string | null;
  release_date?: string;
  vote_average?: number;
  known_for_department?: string;
  adult?: boolean;
};

/** Movies and people for a title or a name; TV series are left out (SPEC: movies only). */
export async function searchMulti(query: string, locale: Locale, page = 1): Promise<SearchResults> {
  const data = unwrap(
    await tmdbClient(cacheFor.sixHours).GET("/3/search/multi", {
      params: { query: { query, include_adult: false, language: tmdbLanguage[locale], page } },
    }),
    "la ricerca",
  );
  const results = (data.results ?? []) as RawMulti[];
  return {
    movies: compact(results.filter((result) => result.media_type === "movie").map(toMovieSummary)),
    people: compact(results.filter((result) => result.media_type === "person").map(toPersonSummary)),
    totalPages: data.total_pages ?? 1,
  };
}

/** The person a name most likely means for a role: the first result known for that department, else the first. */
export async function findPerson(name: string, department: "Directing" | "Acting", locale: Locale): Promise<PersonSummary | null> {
  const data = unwrap(
    await tmdbClient(cacheFor.sevenDays).GET("/3/search/person", {
      params: { query: { query: name, include_adult: false, language: tmdbLanguage[locale] } },
    }),
    "la ricerca delle persone",
  );
  const people = compact((data.results ?? []).map(toPersonSummary));
  return people.find((person) => person.department === department) ?? people[0] ?? null;
}
