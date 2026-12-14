import { FadeImage } from "./fade-image";
import { tmdbImage, type PosterSize, type ProfileSize } from "@/lib/tmdb/images";

// TMDB images at TMDB's own sizes, unoptimized: they are already resized, and nothing is stored here (CLAUDE.md).
export function Poster({
  path,
  size,
  alt,
  kind = "poster",
  className = "",
  priority = false,
}: {
  path: string | null;
  size: PosterSize | ProfileSize;
  alt: string;
  kind?: "poster" | "profile";
  className?: string;
  priority?: boolean;
}) {
  const src = tmdbImage(path, size);
  const box = `aspect-[2/3] w-full overflow-hidden rounded-xl bg-crimson ${className}`;
  if (!src) {
    return (
      <div
        role={alt ? "img" : undefined}
        aria-label={alt || undefined}
        aria-hidden={alt ? undefined : true}
        className={`${box} flex items-center justify-center bg-gradient-to-br from-olive via-crimson to-rust`}
      >
        <svg aria-hidden="true" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-ink/60">
          {kind === "poster" ? (
            <path d="M4 5h16v14H4zM4 9h16M8 5v4M12 5v4M16 5v4" />
          ) : (
            <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0" />
          )}
        </svg>
      </div>
    );
  }
  return (
    <div className={box}>
      <FadeImage src={src} alt={alt} width={342} height={513} unoptimized priority={priority} className="h-full w-full object-cover" />
    </div>
  );
}
