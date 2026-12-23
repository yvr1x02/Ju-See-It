import { useTranslations } from "next-intl";
import { yearOf } from "@/lib/movie-facts";
import type { MovieSummary } from "@/lib/tmdb/types";
import { MovieLink } from "./movie-link";
import { Poster } from "./poster";

// The whole card is one link, named by the title; the poster is decoration next to it. Held down, the
// link opens the film's quick actions (MovieLink).
// `children` go below the link, for actions on the card (La mia lista); `badge` sits on the poster's corner
// and is read after the title.
// `compact`: smaller text on the phone, for three posters per row.
export function MovieCard({ movie, note, badge, compact = false, children }: { movie: MovieSummary; note?: React.ReactNode; badge?: string; compact?: boolean; children?: React.ReactNode }) {
  const t = useTranslations("Movie");
  const year = yearOf(movie.releaseDate);
  const small = compact ? "text-xs sm:text-small" : "text-small";
  return (
    <li className="relative flex flex-col gap-2">
      <MovieLink movie={{ id: movie.id, title: movie.title, posterPath: movie.posterPath, releaseDate: movie.releaseDate }} className={`group flex h-full flex-col rounded-xl ${compact ? "gap-1 sm:gap-2" : "gap-2"} text-ink no-underline transition-opacity active:opacity-70`}>
        <span className="relative block transition-transform group-hover:-translate-y-1 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0">
          <Poster path={movie.posterPath} size="w342" alt="" />
          {badge ? (
            <span aria-hidden="true" className="absolute top-2 left-2 rounded-full bg-fuchsia px-2.5 py-0.5 text-[0.75rem] leading-5 font-semibold text-on-accent shadow-md">
              {badge}
            </span>
          ) : null}
        </span>
        <span className={`font-semibold leading-snug group-hover:underline ${compact ? "max-sm:mt-1 max-sm:line-clamp-2 max-sm:text-[0.8125rem]" : ""}`}>
          {movie.title}
          {/* The badge, read after the title. */}
          {badge ? <span className="sr-only"> ({badge})</span> : null}
        </span>
        <span className={`text-ink-muted ${small}`}>
          {year ?? t("noYear")}
          {movie.voteAverage > 0 ? (
            <>
              {" · "}
              <span className="text-amber">★ {t("rating", { value: movie.voteAverage })}</span>
            </>
          ) : null}
        </span>
        {note ? <span className={`${small} font-semibold text-pistachio`}>{note}</span> : null}
      </MovieLink>
      {children}
    </li>
  );
}

export function MovieGrid({ children, label, compact = false }: { children: React.ReactNode; label?: string; compact?: boolean }) {
  return (
    <ul aria-label={label} className={`grid gap-y-6 sm:grid-cols-3 sm:gap-x-4 md:grid-cols-4 lg:grid-cols-6 ${compact ? "grid-cols-3 gap-x-3" : "grid-cols-2 gap-x-4"}`}>
      {children}
    </ul>
  );
}

/**
 * A film as a row (search results): poster, title, year and vote, and where it streams. The whole row is
 * one link; `platforms` are the subscription platforms in Italy, the user's own first.
 */
export function MovieListItem({ movie, platforms, mine }: { movie: MovieSummary; platforms?: { id: number; name: string }[]; mine?: number[] }) {
  const t = useTranslations("Movie");
  const year = yearOf(movie.releaseDate);
  const sorted = platforms ? [...platforms].sort((a, b) => Number(mine?.includes(b.id)) - Number(mine?.includes(a.id))) : [];
  return (
    <li>
      <MovieLink
        movie={{ id: movie.id, title: movie.title, posterPath: movie.posterPath, releaseDate: movie.releaseDate }}
        className="group flex items-center gap-4 rounded-card border border-border bg-surface/60 p-2.5 pr-4 text-ink no-underline transition-colors hover:bg-raised active:bg-raised"
      >
        <div className="w-16 shrink-0">
          <Poster path={movie.posterPath} size="w185" alt="" />
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <span className="font-semibold leading-snug group-hover:underline">{movie.title}</span>
          <span className="text-small text-ink-muted">
            {year ?? t("noYear")}
            {movie.voteAverage > 0 ? (
              <>
                {" · "}
                <span className="text-amber">★ {t("rating", { value: movie.voteAverage })}</span>
              </>
            ) : null}
          </span>
          {sorted.length ? (
            <span className="line-clamp-2 text-small font-semibold text-pistachio">
              {t("streamingOn", { names: sorted.slice(0, 3).map((platform) => platform.name).join(", ") })}
            </span>
          ) : null}
        </div>
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="ml-auto shrink-0 text-ink-muted">
          <path d="M9 6l6 6-6 6" />
        </svg>
      </MovieLink>
    </li>
  );
}

export function MovieList({ children, label }: { children: React.ReactNode; label?: string }) {
  return (
    <ul aria-label={label} className="grid grid-cols-1 gap-2 md:grid-cols-2">
      {children}
    </ul>
  );
}
