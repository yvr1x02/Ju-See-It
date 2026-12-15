"use client";

import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import type { Trailer } from "@/lib/movie-facts";

// The trailer plays here, in the page (also in the app installed on the phone, which a YouTube link would leave).
// The player loads only on tap, from youtube-nocookie.com: before that nothing goes to YouTube.
// `onOpenChange` lets a card (Scopri) put the player where its picture was.
export function TrailerPlayer({
  trailer,
  title,
  otherLanguage,
  onOpenChange,
}: {
  trailer: Trailer;
  title: string;
  otherLanguage: string | null;
  onOpenChange?: (open: boolean) => void;
}) {
  const t = useTranslations("Movie");
  const [open, setOpenState] = useState(false);
  const setOpen = (next: boolean) => {
    setOpenState(next);
    onOpenChange?.(next);
  };
  const opener = useRef<HTMLButtonElement>(null);
  const closer = useRef<HTMLButtonElement>(null);

  if (!open) {
    return (
      <button
        ref={opener}
        type="button"
        onClick={() => {
          setOpen(true);
          requestAnimationFrame(() => closer.current?.focus());
        }}
        className="btn btn-accent w-full sm:w-auto sm:self-start"
      >
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
          <path d="M7 5v14l12-7z" />
        </svg>
        {t("trailer")}
        {otherLanguage ? <span className="font-normal">({otherLanguage})</span> : null}
      </button>
    );
  }

  const params = new URLSearchParams({ autoplay: "1", playsinline: "1", rel: "0", modestbranding: "1" });
  return (
    <section aria-label={t("trailerOf", { title })} className="flex flex-col gap-2">
      <div className="aspect-video w-full overflow-hidden rounded-card border border-border bg-black">
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(trailer.key)}?${params}`}
          title={t("trailerOf", { title })}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          className="size-full"
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          ref={closer}
          type="button"
          onClick={() => {
            setOpen(false);
            requestAnimationFrame(() => opener.current?.focus());
          }}
          className="btn btn-outline"
        >
          {t("closeTrailer")}
        </button>
        <a href={`https://www.youtube.com/watch?v=${encodeURIComponent(trailer.key)}`} target="_blank" rel="noopener noreferrer" className="text-small">
          {t("openOnYoutube")}
          <span className="sr-only"> {t("newTab")}</span>
        </a>
      </div>
    </section>
  );
}
