import { NextResponse, type NextRequest } from "next/server";
import { isLocale } from "@/lib/locales";
import { TmdbRateLimitError } from "@/lib/tmdb/client";
import { tmdbImage } from "@/lib/tmdb/images";
import { yearOf } from "@/lib/movie-facts";
import { searchMulti } from "@/lib/tmdb/search";

export type QuickSearchItem = {
  type: "movie" | "person";
  id: number;
  title: string;
  year: number | null;
  department: string | null;
  image: string | null;
};

// The quick search asks here, so the TMDB token stays on the server (CLAUDE.md).
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim().slice(0, 100) ?? "";
  const locale = request.nextUrl.searchParams.get("locale") ?? "";
  if (q.length < 2 || !isLocale(locale)) return NextResponse.json({ items: [] });
  try {
    const { movies, people } = await searchMulti(q, locale);
    const items: QuickSearchItem[] = [
      ...movies.map((movie) => ({
        type: "movie" as const,
        id: movie.id,
        title: movie.title,
        year: yearOf(movie.releaseDate),
        department: null,
        image: tmdbImage(movie.posterPath, "w185"),
      })),
      ...people.map((person) => ({
        type: "person" as const,
        id: person.id,
        title: person.name,
        year: null,
        department: person.department,
        image: tmdbImage(person.profilePath, "w185"),
      })),
    ].slice(0, 8);
    return NextResponse.json({ items });
  } catch (error) {
    if (error instanceof TmdbRateLimitError) {
      return NextResponse.json({ error: "rate-limit", retryAfter: error.retryAfter }, { status: 429 });
    }
    return NextResponse.json({ error: "unavailable" }, { status: 502 });
  }
}
