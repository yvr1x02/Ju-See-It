import "server-only";
import { premiseKeywords, rankPremiseMatches, type Keyword, type PremiseCandidate } from "@/lib/premise";
import { tmdbLanguage, type Locale } from "@/lib/locales";
import { cacheFor, tmdbClient, unwrap } from "./client";
import { toMovieSummary, type MovieSummary } from "./types";

export type PremiseMatch = { movie: MovieSummary; keyword: Keyword };

type RawMovie = Parameters<typeof toMovieSummary>[0] & { genre_ids?: number[]; vote_count?: number };

/**
 * Films with the same premise (SPEC, section 10): the film's keywords, then up to three searches by
 * keyword, the best known first. 1 + 3 requests, all in the shared cache for 7 days (ADR-0003).
 */
export async function getPremiseMatches(id: number, genreIds: number[], locale: Locale): Promise<PremiseMatch[]> {
  const client = tmdbClient(cacheFor.sevenDays);
  const data = unwrap(await client.GET("/3/movie/{movie_id}/keywords", { params: { path: { movie_id: String(id) } } }), "le parole chiave");
  const keywords = premiseKeywords(
    (data.keywords ?? []).flatMap((keyword) => (typeof keyword.id === "number" && keyword.name ? [{ id: keyword.id, name: keyword.name }] : [])),
  );
  if (!keywords.length) return [];

  const pages = await Promise.all(
    keywords.map((keyword) =>
      client
        .GET("/3/discover/movie", {
          params: {
            query: {
              include_adult: false,
              language: tmdbLanguage[locale],
              sort_by: "vote_count.desc",
              "vote_count.gte": 50,
              with_keywords: String(keyword.id),
            },
          },
        })
        .then((result) => unwrap(result, "i film con la stessa premessa"))
        .catch(() => ({ results: [] })),
    ),
  );

  const found: PremiseCandidate<MovieSummary>[] = keywords.flatMap((keyword, index) =>
    ((pages[index].results ?? []) as RawMovie[]).flatMap((raw) => {
      const movie = toMovieSummary(raw);
      return movie ? [{ movie: { ...movie, genreIds: raw.genre_ids ?? [], voteCount: raw.vote_count ?? 0 }, keyword }] : [];
    }),
  );
  return rankPremiseMatches(id, genreIds, found).map(({ movie, keyword }) => ({
    movie: { id: movie.id, title: movie.title, posterPath: movie.posterPath, releaseDate: movie.releaseDate, voteAverage: movie.voteAverage },
    keyword,
  }));
}
