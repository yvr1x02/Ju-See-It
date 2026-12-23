"use client";

import { useLocale, useTranslations } from "next-intl";
import { isRating, ratingValues } from "@/lib/list";
import { useId, useState } from "react";
import type { MovieAction } from "@/app/api/account/movie/[id]/route";
import type { AccountStates } from "@/lib/tmdb/account";
import { AccountActionError, sendMovieAction } from "./account-actions";
import { movieControlOn, movieTile } from "./movie-control";

type Props = {
  movieId: number;
  title: string;
  initial: AccountStates | null;
  loggedIn: boolean;
  loginHref: string;
  /** After each change TMDB has saved (the quick actions on a poster refresh the page behind on closing). */
  onChange?: (states: AccountStates) => void;
  /** The user's lists and the shared ones: a fourth tile, "Liste", opens them. */
  children?: React.ReactNode;
};

// The film in the user's TMDB list (SPEC, section 6): "Da vedere", "Preferito" and the vote. Without
// login, one line that explains why and leads to the login.
export function MovieActions({ movieId, title, initial, loggedIn, loginHref, onChange, children }: Props) {
  const t = useTranslations("MovieActions");
  const locale = useLocale();
  const ratingId = useId();
  const listsId = useId();
  const [listsOpen, setListsOpen] = useState(false);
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
      onChange?.(result.states);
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

  const numberFormat = new Intl.NumberFormat(locale);

  return (
    <section aria-label={t("label", { title })} className="flex flex-col gap-3">
      <div className={`grid gap-2 sm:max-w-lg ${children ? "grid-cols-4" : "grid-cols-3"}`}>
        <button
          type="button"
          aria-pressed={states.watchlist}
          disabled={busy}
          onClick={() => run({ action: "watchlist", value: !states.watchlist }, (next) => (next.watchlist ? t("addedWatchlist") : t("removedWatchlist")), { ...states, watchlist: !states.watchlist })}
          className={`${movieTile} ${states.watchlist ? movieControlOn : ""}`}
        >
          <Icon>{states.watchlist ? <path d="M5 12.5l4.5 4.5L19 7.5" /> : <path d="M12 5v14M5 12h14" />}</Icon>
          {t("watchlist")}
        </button>
        <button
          type="button"
          aria-pressed={states.favorite}
          disabled={busy}
          onClick={() => run({ action: "favorite", value: !states.favorite }, (next) => (next.favorite ? t("addedFavorite") : t("removedFavorite")), { ...states, favorite: !states.favorite })}
          className={`${movieTile} ${states.favorite ? movieControlOn : ""}`}
        >
          <Icon filled={states.favorite}>
            <path d="M12 20S4 15 4 9.5A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.5C20 15 12 20 12 20z" />
          </Icon>
          {t("favorite")}
        </button>
        {/* Seen and vote in one step (2026-12-16): on TMDB a film is "seen" when it has a vote, so choosing
            the vote in the menu saves it at once, marks the film seen and takes it out of "Da vedere".
            A tile like the others; the native list opens on tap. */}
        <div className={`${movieTile} relative has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-pistachio ${states.rating !== null ? movieControlOn : ""}`}>
          <label htmlFor={ratingId} className="sr-only">
            {t("rateLabel")}
          </label>
          <Icon filled={states.rating !== null}>
            <path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z" />
          </Icon>
          <span aria-hidden="true">{states.rating !== null ? `${t("seen")} · ${numberFormat.format(states.rating)}` : t("seen")}</span>
          <select
            id={ratingId}
            value={states.rating !== null ? String(states.rating) : ""}
            disabled={busy}
            onChange={(event) => {
              const value = Number(event.target.value);
              if (!isRating(value)) return;
              run({ action: "rate", value }, (_, removed) => (removed ? t("ratedAndRemoved", { value }) : t("rated", { value })), {
                ...states,
                rating: value,
              });
            }}
            className="absolute inset-0 cursor-pointer opacity-0"
          >
            {states.rating === null ? (
              <option value="" disabled>
                {t("saveRating")}
              </option>
            ) : null}
            {ratingValues.map((value) => (
              <option key={value} value={value}>
                {numberFormat.format(value)}
              </option>
            ))}
          </select>
        </div>
        {children ? (
          <button type="button" aria-expanded={listsOpen} aria-controls={listsId} onClick={() => setListsOpen(!listsOpen)} className={`${movieTile} ${listsOpen ? "bg-raised" : ""}`}>
            <Icon>
              <path d="M4 6h12M4 11h12M4 16h7M17 13v7M13.5 16.5h7" />
            </Icon>
            {t("lists")}
          </button>
        ) : null}
      </div>
      {/* The lists are read from TMDB only when asked for. */}
      {children ? (
        <div id={listsId} hidden={!listsOpen} className="flex flex-col gap-2 sm:max-w-lg">
          {listsOpen ? children : null}
        </div>
      ) : null}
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

function Icon({ children, filled = false }: { children: React.ReactNode; filled?: boolean }) {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
      {children}
    </svg>
  );
}
