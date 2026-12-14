import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { yearOf } from "@/lib/movie-facts";
import type { MovieSummary } from "@/lib/tmdb/types";
import { Poster } from "./poster";

// The whole card is one link, named by the title; the poster is decoration next to it.
// `children` go below the link, for actions on the card (La mia lista).
export function MovieCard({ movie, note, children }: { movie: MovieSummary; note?: React.ReactNode; children?: React.ReactNode }) {
  const t = useTranslations("Movie");
  const year = yearOf(movie.releaseDate);
  return (
    <li className="relative flex flex-col gap-2">
      <Link href={`/movie/${movie.id}`} className="group flex h-full flex-col gap-2 rounded-xl text-ink no-underline transition-opacity active:opacity-70">
        <Poster path={movie.posterPath} size="w342" alt="" className="transition-transform group-hover:-translate-y-1 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0" />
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
        {note ? <span className="text-small font-semibold text-pistachio">{note}</span> : null}
      </Link>
      {children}
    </li>
  );
}

export function MovieGrid({ children, label }: { children: React.ReactNode; label?: string }) {
  return (
    <ul aria-label={label} className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
      {children}
    </ul>
  );
}
