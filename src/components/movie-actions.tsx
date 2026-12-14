"use client";

import { useLocale, useTranslations } from "next-intl";
import { useId, useState } from "react";
import type { MovieAction } from "@/app/api/account/movie/[id]/route";
import { ratingValues } from "@/lib/list";
import type { AccountStates } from "@/lib/tmdb/account";
import { AccountActionError, sendMovieAction } from "./account-actions";
import { movieControl, movieControlOn } from "./movie-control";

type Props = { movieId: number; title: string; initial: AccountStates | null; loggedIn: boolean; loginHref: string };

// The film in the user's TMDB list (SPEC, section 6): "Da vedere", "Preferito" and the vote. Without
// login, one line that explains why and leads to the login.
export function MovieActions({ movieId, title, initial, loggedIn, loginHref }: Props) {
  const t = useTranslations("MovieActions");
  const locale = useLocale();
  const ratingId = useId();
  const [states, setStates] = useState(initial);
  const [vote, setVote] = useState(String(initial?.rating ?? 7));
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
  const numberFormat = new Intl.NumberFormat(locale);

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
      <form
        className="grid grid-cols-2 gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const value = Number(vote);
          run({ action: "rate", value }, (_, removed) =>
            removed ? t("ratedAndRemoved", { value }) : t("rated", { value }),
          );
        }}
      >
        <label htmlFor={ratingId} className="sr-only">
          {t("rateLabel")}
        </label>
        {/* The vote: the star and the number in a pill like the buttons; the native list opens on tap. */}
        <div className={`${movieControl} relative ${states.rating !== null ? movieControlOn : ""}`}>
          <span aria-hidden="true">★</span>
          <span aria-hidden="true">{numberFormat.format(Number(vote))}</span>
          <svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="opacity-70">
            <path d="M6 9l6 6 6-6" />
          </svg>
          <select
            id={ratingId}
            value={vote}
            onChange={(event) => setVote(event.target.value)}
            className="absolute inset-0 cursor-pointer opacity-0"
          >
            {ratingValues.map((value) => (
              <option key={value} value={value}>
                {numberFormat.format(value)}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" disabled={busy} className={movieControl}>
          {states.rating !== null ? t("changeRating") : t("saveRating")}
        </button>
        {states.rating !== null ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => run({ action: "unrate" }, () => t("unrated"))}
            className="col-span-2 justify-self-start text-small text-fuchsia underline"
          >
            {t("removeRating")}
          </button>
        ) : null}
      </form>
      {/* Takes room only when it has something to say; empty, it is still there for screen readers. */}
      <p role="status" className={message ? `text-small ${failed ? "text-amber" : "text-ink-muted"}` : "sr-only"}>
        {message}
      </p>
    </section>
  );
}
