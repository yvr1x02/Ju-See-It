// "La mia lista" (SPEC, section 6): the three TMDB lists and the page's filters. Pure and tested.

export const listTabs = ["watchlist", "rated", "favorites"] as const;
export type ListTab = (typeof listTabs)[number];

/** The two orders TMDB can give, by when a film was added. */
export type ListSort = "newest" | "oldest";

export type ListQuery = { tab: ListTab; rating: number | null; sort: ListSort; page: number };

type Params = Record<string, string | string[] | undefined>;
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** TMDB votes: from 0.5 to 10, in steps of 0.5. */
export const ratingValues = Array.from({ length: 20 }, (_, index) => (index + 1) / 2);

export function isRating(value: number): boolean {
  return Number.isFinite(value) && value >= 0.5 && value <= 10 && Number.isInteger(value * 2);
}

/** `?rating=8` keeps the votes from 8.0 to 8.5, as in Anime Tracker; only on "Visti". */
export function parseListQuery(params: Params): ListQuery {
  const tab = listTabs.find((candidate) => candidate === first(params.tab)) ?? "watchlist";
  const rating = Number(first(params.rating));
  const page = Number(first(params.page));
  return {
    tab,
    rating: tab === "rated" && Number.isInteger(rating) && rating >= 1 && rating <= 10 ? rating : null,
    sort: first(params.sort) === "oldest" ? "oldest" : "newest",
    page: Number.isInteger(page) && page >= 1 && page <= 500 ? page : 1,
  };
}

export function inRatingBucket(vote: number, bucket: number): boolean {
  return vote >= bucket && vote <= bucket + 0.5;
}
