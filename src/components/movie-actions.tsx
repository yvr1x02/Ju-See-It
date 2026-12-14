"use client";

import { useLocale, useTranslations } from "next-intl";
import { useId, useState } from "react";
import type { MovieAction } from "@/app/api/account/movie/[id]/route";
import { ratingValues } from "@/lib/list";
import type { AccountStates } from "@/lib/tmdb/account";
import { AccountActionError, sendMovieAction } from "./account-actions";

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

  const toggle = "flex min-h-11 items-center justify-center gap-2 rounded-full px-4 text-small font-semibold transition-transform motion-safe:active:scale-95";
  const on = "bg-pistachio text-on-accent";
  const off = "border border-border-strong text-ink hover:bg-raised";
  const numberFormat = new Intl.NumberFormat(locale);

  return (
    <section aria-label={t("label", { title })} className="flex flex-col gap-3">
      <h2 aria-hidden="true" className="text-small font-semibold uppercase tracking-wide text-ink-muted">
        {t("heading")}
      </h2>
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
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
        className="flex flex-wrap items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const value = Number(vote);
          run({ action: "rate", value }, (_, removed) =>
            removed ? t("ratedAndRemoved", { value }) : t("rated", { value }),
          );
        }}
      >
        <label htmlFor={ratingId} className="text-small font-semibold">
          {states.rating !== null ? t("yourRating", { value: states.rating }) : t("rateLabel")}
        </label>
        <select
          id={ratingId}
          value={vote}
          onChange={(event) => setVote(event.target.value)}
          className="min-h-11 rounded-control border border-border-strong bg-bg px-3 text-ink"
        >
          {ratingValues.map((value) => (
            <option key={value} value={value}>
              {numberFormat.format(value)}
            </option>
          ))}
        </select>
        <button type="submit" disabled={busy} className="btn btn-primary px-4 text-small">
          {states.rating !== null ? t("changeRating") : t("saveRating")}
        </button>
        {states.rating !== null ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => run({ action: "unrate" }, () => t("unrated"))}
            className="min-h-11 rounded-control border border-border-strong px-4 text-small font-semibold text-ink hover:bg-raised"
          >
            {t("removeRating")}
          </button>
        ) : null}
      </form>
      <p role="status" className={`min-h-5 text-small ${failed ? "text-amber" : "text-ink-muted"}`}>
        {message}
      </p>
    </section>
  );
}
