"use client";

import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import type { MovieAction } from "@/app/api/account/movie/[id]/route";
import type { AccountStates } from "@/lib/tmdb/account";
import { AccountActionError, sendMovieAction } from "./account-actions";
import { movieControl, movieControlOn } from "./movie-control";

type Props = { movieId: number; title: string; initial: AccountStates | null; loggedIn: boolean; loginHref: string };

// The film in the user's TMDB list (SPEC, section 6): "Da vedere", "Preferito" and the vote. Without
// login, one line that explains why and leads to the login.
export function MovieActions({ movieId, title, initial, loggedIn, loginHref }: Props) {
  const t = useTranslations("MovieActions");
  const [states, setStates] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);

  if (!states && loggedIn) return <p className="text-ink-muted">{t("statesUnavailable")}</p>;
  if (!states) {
    return (
      <p className="text-ink-muted">
        {t.rich("loginPrompt", { link: (chunks) => <a href={loginHref}>{chunks}</a> })}
      </p>
    );
  }

  // `optimistic`: what the buttons show at once, before TMDB answers; on an error they go back.
  async function run(action: MovieAction, done: (next: AccountStates, removed: boolean) => string, optimistic?: AccountStates) {
    const before = states;
    setBusy(true);
    setFailed(false);
    if (optimistic) setStates(optimistic);
    try {
      const result = await sendMovieAction(movieId, action);
      setStates(result.states);
      setMessage(done(result.states, result.removedFromWatchlist));
    } catch (error) {
      if (optimistic) setStates(before);
      setFailed(true);
      if (error instanceof AccountActionError && error.reason === "login") setMessage(t("errorLogin"));
      else if (error instanceof AccountActionError && error.reason === "rateLimit") setMessage(t("errorRateLimit"));
      else setMessage(t("errorAction"));
    } finally {
      setBusy(false);
    }
  }

  // One shape for every control here and for the user's lists below: a pill, filled pistachio when "yours".
  const toggle = movieControl;
  const on = movieControlOn;
  const off = "";

  return (
    <section aria-label={t("label", { title })} className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          aria-pressed={states.watchlist}
          disabled={busy}
          onClick={() => run({ action: "watchlist", value: !states.watchlist }, (next) => (next.watchlist ? t("addedWatchlist") : t("removedWatchlist")), { ...states, watchlist: !states.watchlist })}
          className={`${toggle} ${states.watchlist ? on : off}`}
        >
          <span aria-hidden="true">{states.watchlist ? "✓" : "+"}</span>
          {t("watchlist")}
        </button>
        <button
          type="button"
          aria-pressed={states.favorite}
          disabled={busy}
          onClick={() => run({ action: "favorite", value: !states.favorite }, (next) => (next.favorite ? t("addedFavorite") : t("removedFavorite")), { ...states, favorite: !states.favorite })}
          className={`${toggle} ${states.favorite ? on : off}`}
        >
          <span aria-hidden="true">{states.favorite ? "♥" : "♡"}</span>
          {t("favorite")}
        </button>
      </div>
      {/* Seen and vote in one tap (2026-12-16): on TMDB a film is "seen" when it has a vote, so a star
          marks it seen with that vote, and takes it out of "Da vedere" as before. */}
      <StarRating
        rating={states.rating}
        busy={busy}
        label={t("rateLabel")}
        prompt={states.rating !== null ? t("seenWithRating", { value: states.rating }) : t("seenPrompt")}
        starLabel={(value) => t("star", { value })}
        onRate={(value) =>
          run({ action: "rate", value }, (_, removed) => (removed ? t("ratedAndRemoved", { value }) : t("rated", { value })), {
            ...states,
            rating: value,
          })
        }
      />
      {states.rating !== null ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => run({ action: "unrate" }, () => t("unrated"), { ...states, rating: null })}
          className="justify-self-start self-start text-small text-fuchsia underline"
        >
          {t("removeRating")}
        </button>
      ) : null}
      {/* Takes room only when it has something to say; empty, it is still there for screen readers. */}
      <p role="status" className={message ? `text-small ${failed ? "text-amber" : "text-ink-muted"}` : "sr-only"}>
        {message}
      </p>
    </section>
  );
}

const stars = Array.from({ length: 10 }, (_, index) => index + 1);
const starPath = "M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z";

type StarRatingProps = {
  rating: number | null;
  busy: boolean;
  label: string;
  prompt: string;
  starLabel: (value: number) => string;
  onRate: (value: number) => void;
};

// Ten stars, one per point of TMDB's vote. Tab enters the group once, the arrows move between stars
// and Enter or a tap saves: moving does not send anything to TMDB.
function StarRating({ rating, busy, label, prompt, starLabel, onRate }: StarRatingProps) {
  const [hover, setHover] = useState<number | null>(null);
  const [focus, setFocus] = useState(() => Math.max(1, Math.round(rating ?? 7)));
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const shown = hover ?? rating ?? 0;

  function move(to: number) {
    const next = Math.min(10, Math.max(1, to));
    setFocus(next);
    refs.current[next - 1]?.focus();
  }

  return (
    <div className="flex flex-col gap-1">
      <p className="text-small font-semibold text-ink-muted" aria-hidden="true">
        {prompt}
      </p>
      <div
        role="group"
        aria-label={label}
        className="flex w-full max-w-md"
        onPointerLeave={() => setHover(null)}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight" || event.key === "ArrowUp") move(focus + 1);
          else if (event.key === "ArrowLeft" || event.key === "ArrowDown") move(focus - 1);
          else if (event.key === "Home") move(1);
          else if (event.key === "End") move(10);
          else return;
          event.preventDefault();
        }}
      >
        {stars.map((value) => {
          // A vote saved on TMDB with a half point (7.5) shows its last star half full.
          const fill = shown >= value ? 1 : shown >= value - 0.5 ? 0.5 : 0;
          return (
            <button
              key={value}
              ref={(element) => {
                refs.current[value - 1] = element;
              }}
              type="button"
              tabIndex={value === focus ? 0 : -1}
              aria-label={starLabel(value)}
              aria-pressed={rating !== null && Math.ceil(rating) === value}
              disabled={busy}
              onPointerEnter={(event) => {
                if (event.pointerType === "mouse") setHover(value);
              }}
              onFocus={() => setFocus(value)}
              onClick={() => {
                setHover(null);
                onRate(value);
              }}
              className="relative flex min-h-11 min-w-6 flex-1 items-center justify-center rounded-full text-border-strong transition-transform disabled:opacity-60 motion-safe:active:scale-90"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-7 max-w-full">
                <defs>
                  <clipPath id={`star-half-${value}`}>
                    <rect x="0" y="0" width={24 * fill} height="24" />
                  </clipPath>
                </defs>
                <path d={starPath} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
                {fill > 0 ? (
                  <path
                    d={starPath}
                    clipPath={`url(#star-half-${value})`}
                    className={hover !== null ? "fill-pistachio/60" : "fill-pistachio"}
                    stroke="none"
                  />
                ) : null}
              </svg>
            </button>
          );
        })}
      </div>
    </div>
  );
}
