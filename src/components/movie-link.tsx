"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { yearOf } from "@/lib/movie-facts";
import type { AccountStates } from "@/lib/tmdb/account";
import { AccountActionError, fetchMovieStates } from "./account-actions";
import { MovieActions } from "./movie-actions";
import { Poster } from "./poster";

export type LinkedMovie = { id: number; title: string; posterPath: string | null; releaseDate: string | null };

// How long a finger has to stay on a poster, and how far it may move (a scroll) before it no longer counts.
const holdMs = 450;
const slopPx = 10;

/**
 * A link to a film's page that, held down with a finger, opens its quick actions instead (2026-12-16): "Da
 * vedere", "Preferito" and the vote, the same controls as the film's page, without leaving the list. Only
 * touch: the mouse keeps its own menu (open in a new tab) and the film's page has every action for the
 * keyboard. The page behind is refreshed on closing when something changed, so La mia lista shows it.
 */
export function MovieLink({ movie, className, children, ...rest }: { movie: LinkedMovie; className?: string; children: ReactNode; "aria-label"?: string }) {
  const [open, setOpen] = useState(false);
  const timer = useRef<number | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  // The press became the quick actions: the click that follows must not open the page.
  const held = useRef(false);

  function cancel() {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
    start.current = null;
  }

  function hold() {
    cancel();
    held.current = true;
    navigator.vibrate?.(12);
    setOpen(true);
  }

  useEffect(() => cancel, []);

  return (
    <>
      <Link
        href={`/movie/${movie.id}`}
        className={`select-none [-webkit-touch-callout:none] ${className ?? ""}`}
        {...rest}
        onPointerDown={(event) => {
          held.current = false;
          if (event.pointerType === "mouse" || !event.isPrimary) return;
          cancel();
          start.current = { x: event.clientX, y: event.clientY };
          timer.current = window.setTimeout(hold, holdMs);
        }}
        onPointerMove={(event) => {
          if (start.current && Math.hypot(event.clientX - start.current.x, event.clientY - start.current.y) > slopPx) cancel();
        }}
        onPointerUp={cancel}
        onPointerCancel={cancel}
        // Android opens its own link menu on a long press: the quick actions take its place.
        onContextMenu={(event) => {
          if (!start.current && !held.current) return;
          event.preventDefault();
          if (!held.current) hold();
        }}
        onClick={(event) => {
          if (!held.current) return;
          event.preventDefault();
          held.current = false;
        }}
      >
        {children}
      </Link>
      {open ? createPortal(<QuickActions movie={movie} onClosed={() => setOpen(false)} />, document.body) : null}
    </>
  );
}

type Loaded = { kind: "loading" } | { kind: "ready"; states: AccountStates } | { kind: "loggedOut" } | { kind: "unavailable" };

/** The quick actions, as a sheet from the bottom on the phone: a native modal <dialog> (focus inside, Esc closes). */
function QuickActions({ movie, onClosed }: { movie: LinkedMovie; onClosed: () => void }) {
  const t = useTranslations("QuickActions");
  const movieT = useTranslations("Movie");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  // A press that began on the sheet: the finger that opened it, lifting off, must not click what is under it.
  const pressed = useRef(false);
  const changed = useRef(false);
  const [loaded, setLoaded] = useState<Loaded>({ kind: "loading" });
  const titleId = `quick-actions-${movie.id}`;
  const year = yearOf(movie.releaseDate);
  const login = `/api/auth/login?${new URLSearchParams({ locale, next: `/${locale}${pathname === "/" ? "" : pathname}` })}`;

  useEffect(() => {
    dialogRef.current?.showModal();
    let stale = false;
    fetchMovieStates(movie.id)
      .then((states) => !stale && setLoaded({ kind: "ready", states }))
      .catch((error) => {
        if (stale) return;
        setLoaded(error instanceof AccountActionError && error.reason === "login" ? { kind: "loggedOut" } : { kind: "unavailable" });
      });
    return () => {
      stale = true;
    };
  }, [movie.id]);

  function close() {
    dialogRef.current?.close();
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={() => {
        if (changed.current) router.refresh();
        onClosed();
      }}
      onPointerDownCapture={() => {
        pressed.current = true;
      }}
      // `detail` is 0 for a click made with the keyboard or a screen reader.
      onClickCapture={(event) => {
        if (pressed.current || event.detail === 0) return;
        event.preventDefault();
        event.stopPropagation();
      }}
      // A tap outside the sheet closes it.
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
      className="mx-auto mt-auto mb-0 w-full max-w-lg rounded-t-card border border-b-0 border-border bg-surface p-0 text-ink backdrop:bg-black/70 backdrop:backdrop-blur-sm sm:mb-auto sm:rounded-card sm:border-b motion-safe:transition-transform motion-safe:duration-200 motion-safe:starting:translate-y-8"
    >
      <div className="flex flex-col gap-4 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <span aria-hidden="true" className="mx-auto -mt-2 h-1 w-10 rounded-full bg-border-strong sm:hidden" />
        <div className="flex items-start gap-4">
          <span className="w-16 shrink-0">
            <Poster path={movie.posterPath} size="w185" alt="" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <h2 id={titleId} className="font-display text-xl font-semibold leading-snug">
              {movie.title}
            </h2>
            <p className="text-small text-ink-muted">{year ?? movieT("noYear")}</p>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label={t("close")}
            className="-mt-1 -mr-1 flex size-11 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-raised hover:text-ink"
          >
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        {loaded.kind === "loading" ? (
          <p role="status" className="flex min-h-24 items-center text-ink-muted">
            {t("loading")}
          </p>
        ) : (
          <MovieActions
            movieId={movie.id}
            title={movie.title}
            initial={loaded.kind === "ready" ? loaded.states : null}
            loggedIn={loaded.kind !== "loggedOut"}
            loginHref={login}
            onChange={() => {
              changed.current = true;
            }}
          />
        )}

        <Link href={`/movie/${movie.id}`} onClick={close} className="btn btn-outline self-stretch justify-center">
          {t("openPage")}
        </Link>
      </div>
    </dialog>
  );
}
