"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Link } from "@/i18n/navigation";
import { yearOf } from "@/lib/movie-facts";
import { platformsFirst, swipeChoice, type SwipeCard, type SwipeChoice } from "@/lib/swipe";
import { tmdbImage } from "@/lib/tmdb/images";
import { AccountActionError, sendMovieAction } from "./account-actions";
import { EmptyState } from "./empty-state";
import { FadeImage } from "./fade-image";
import { TrailerPlayer } from "./trailer-player";

type Props = {
  cards: SwipeCard[];
  /** The user's platforms, in pistachio on the cards. */
  mine: number[];
  loggedIn: boolean;
  loginHref: string;
  /** The next round, when there is one; else the deck starts again from the first. */
  nextHref: string | null;
};

type Choice = { card: SwipeCard; choice: SwipeChoice };

/** How long a card takes to fly off, in ms; with reduced motion it just goes. */
const leaveMs = 220;

// One film at a time (SPEC, "Scopri"): drag the card right to put it in "Da vedere" on TMDB, left to skip it.
// The two buttons under the card do the same, for the keyboard, screen readers and whoever prefers a tap;
// the arrow keys too. Nothing is kept in the browser (ADR-0002): a skipped film can come back another day.
export function SwipeDeck({ cards, mine, loggedIn, loginHref, nextHref }: Props) {
  const t = useTranslations("Swipe");
  const [index, setIndex] = useState(0);
  const [history, setHistory] = useState<Choice[]>([]);
  const [message, setMessage] = useState<React.ReactNode>("");
  const [failed, setFailed] = useState(false);
  const [leaving, setLeaving] = useState<SwipeChoice | null>(null);
  const [dx, setDx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [cardWidth, setCardWidth] = useState(360);
  const drag = useRef<{ x: number; y: number; pointer: number; horizontal: boolean } | null>(null);
  const cardRef = useRef<HTMLElement>(null);
  const reducedMotion = useRef(false);

  useEffect(() => {
    reducedMotion.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  // The arrow keys anywhere on the page, except while typing or in a dialog (the quick search).
  const chooseRef = useRef<(choice: SwipeChoice) => void>(() => {});
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const target = event.target as Element | null;
      if (target?.closest("input, textarea, select, [contenteditable], dialog, [role=dialog]")) return;
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      chooseRef.current(event.key === "ArrowLeft" ? "skip" : "watchlist");
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const card = cards[index];
  const next = cards[index + 1];

  function say(text: React.ReactNode, isError = false) {
    setMessage(text);
    setFailed(isError);
  }

  function errorText(error: unknown, title: string) {
    if (error instanceof AccountActionError && error.reason === "login") return t("errorLogin");
    if (error instanceof AccountActionError && error.reason === "rateLimit") return t("errorRateLimit");
    return t("errorAdd", { title });
  }

  function choose(choice: SwipeChoice) {
    if (!card || leaving) return;
    if (choice === "watchlist" && !loggedIn) {
      setDx(0);
      say(t.rich("loginToSave", { link: (chunks) => <a href={loginHref}>{chunks}</a> }));
      return;
    }
    const chosen = card;
    const position = index;
    const go = () => {
      setLeaving(null);
      setDx(0);
      setIndex(position + 1);
      setHistory((before) => [...before, { card: chosen, choice }]);
    };
    if (reducedMotion.current) go();
    else {
      setLeaving(choice);
      window.setTimeout(go, leaveMs);
    }
    if (choice === "skip") {
      say(t("skipped", { title: chosen.title }));
      return;
    }
    say(t("adding", { title: chosen.title }));
    sendMovieAction(chosen.id, { action: "watchlist", value: true })
      .then(() => say(t("added", { title: chosen.title })))
      .catch((error: unknown) => {
        // The film comes back on top, so the user can try again.
        window.setTimeout(() => {
          setIndex(position);
          setHistory((before) => before.filter((entry) => entry.card.id !== chosen.id));
        }, reducedMotion.current ? 0 : leaveMs);
        say(errorText(error, chosen.title), true);
      });
  }

  useEffect(() => {
    chooseRef.current = choose;
  });

  function undo() {
    const last = history.at(-1);
    if (!last || leaving) return;
    setHistory((before) => before.slice(0, -1));
    setIndex(cards.indexOf(last.card));
    if (last.choice === "skip") {
      say(t("undoneSkip", { title: last.card.title }));
      return;
    }
    sendMovieAction(last.card.id, { action: "watchlist", value: false })
      .then(() => say(t("undoneAdd", { title: last.card.title })))
      .catch((error: unknown) => say(errorText(error, last.card.title), true));
  }

  // Dragging: only sideways moves count, and never from a control or from the trailer, which keeps its own
  // gestures. The card takes every touch (touch-action: none), so the page doesn't move up and down under
  // the finger while swiping; it fits the phone's screen, and the page still scrolls from outside it.
  function onPointerDown(event: React.PointerEvent) {
    if (event.button !== 0 || leaving || (event.target as Element).closest("a, button, iframe, select")) return;
    drag.current = { x: event.clientX, y: event.clientY, pointer: event.pointerId, horizontal: false };
  }
  function onPointerMove(event: React.PointerEvent) {
    const start = drag.current;
    if (!start || start.pointer !== event.pointerId) return;
    const moveX = event.clientX - start.x;
    const moveY = event.clientY - start.y;
    if (!start.horizontal) {
      if (Math.abs(moveY) > 10 && Math.abs(moveY) > Math.abs(moveX)) {
        drag.current = null;
        return;
      }
      if (Math.abs(moveX) < 10) return;
      start.horizontal = true;
      setDragging(true);
      setCardWidth(cardRef.current?.offsetWidth ?? window.innerWidth);
      cardRef.current?.setPointerCapture(event.pointerId);
    }
    setDx(moveX);
  }
  function onPointerEnd(event: React.PointerEvent, cancelled = false) {
    const start = drag.current;
    drag.current = null;
    if (!start?.horizontal) return;
    setDragging(false);
    const choice = cancelled ? null : swipeChoice(event.clientX - start.x, cardRef.current?.offsetWidth ?? window.innerWidth);
    if (choice) choose(choice);
    else setDx(0);
  }

  const status = (
    <p role="status" className={message ? `min-h-6 text-center text-small ${failed ? "text-amber" : "text-ink-muted"}` : "sr-only"}>
      {message}
    </p>
  );

  if (!card) {
    return (
      <div className="mx-auto flex w-full max-w-md flex-col gap-3">
        {status}
        <EmptyState title={t(cards.length ? "doneTitle" : "noneTitle")} body={cards.length ? t("doneBody") : t("noneBody")}>
          {history.length ? (
            <button type="button" onClick={undo} className="btn btn-outline">
              {t("undo")}
            </button>
          ) : null}
          {nextHref ? (
            <Link href={nextHref} className="btn btn-primary">
              {t("more")}
            </Link>
          ) : cards.length ? (
            <Link href="/swipe" className="btn btn-primary">
              {t("restart")}
            </Link>
          ) : null}
        </EmptyState>
      </div>
    );
  }

  const strength = Math.min(1, Math.abs(dx) / Math.max(80, cardWidth / 3));
  const transform = leaving
    ? `translateX(${leaving === "watchlist" ? 130 : -130}%) rotate(${leaving === "watchlist" ? 12 : -12}deg)`
    : `translateX(${dx}px) rotate(${dx / 24}deg)`;

  return (
    <section aria-label={t("deckLabel")} className="mx-auto flex w-full max-w-md flex-col gap-2.5 sm:gap-3 lg:max-w-lg">
      <div className="relative">
        {/* The next film waits behind, a little smaller: its picture is already loading. */}
        {next ? (
          <div aria-hidden="true" className="absolute inset-x-3 top-2 bottom-0 overflow-hidden rounded-card border border-border bg-surface opacity-60">
            <CardPicture card={next} />
          </div>
        ) : null}
        <article
          key={card.id}
          ref={cardRef}
          aria-labelledby={`swipe-title-${card.id}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={(event) => onPointerEnd(event)}
          onPointerCancel={(event) => onPointerEnd(event, true)}
          style={{
            transform,
            opacity: leaving ? 0 : 1,
            transition: dragging ? "none" : `transform ${leaveMs}ms ease-out, opacity ${leaveMs}ms ease-out`,
          }}
          className="relative flex touch-none flex-col gap-2.5 overflow-hidden rounded-card border border-border bg-surface p-2.5 shadow-xl shadow-black/40 select-none sm:gap-3 sm:p-4"
        >
          <SwipeCardBody card={card} mine={mine} />
          <p className="absolute top-4 right-4 rounded-full bg-bg/80 px-2.5 py-0.5 text-small font-semibold text-ink sm:top-6 sm:right-6">
            {t("position", { current: index + 1, total: cards.length })}
          </p>
          {/* While dragging, a stamp says what letting go will do. */}
          <span
            aria-hidden="true"
            style={{ opacity: dx > 0 ? strength : 0 }}
            className="pointer-events-none absolute top-6 left-6 -rotate-12 rounded-lg border-2 border-pistachio bg-bg/80 px-3 py-1 font-display text-lg font-bold text-pistachio uppercase"
          >
            {t("watchlist")}
          </span>
          <span
            aria-hidden="true"
            style={{ opacity: dx < 0 ? strength : 0 }}
            className="pointer-events-none absolute top-14 right-6 rotate-12 rounded-lg border-2 border-fuchsia bg-bg/80 px-3 py-1 font-display text-lg font-bold text-fuchsia uppercase"
          >
            {t("skip")}
          </span>
        </article>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-3">
        <button type="button" onClick={() => choose("skip")} disabled={Boolean(leaving)} className="btn btn-outline min-h-14 rounded-full px-3 text-center leading-tight">
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" className="shrink-0 max-[359px]:hidden">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
          {t("skip")}
        </button>
        <button
          type="button"
          onClick={undo}
          disabled={!history.length || Boolean(leaving)}
          aria-label={t("undo")}
          title={t("undo")}
          className="btn btn-outline size-11 rounded-full px-0"
        >
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 14L4 9l5-5" />
            <path d="M4 9h10a6 6 0 0 1 0 12h-3" />
          </svg>
        </button>
        <button type="button" onClick={() => choose("watchlist")} disabled={Boolean(leaving)} className="btn btn-primary min-h-14 rounded-full px-3 text-center leading-tight">
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" className="shrink-0 max-[359px]:hidden">
            <path d="M12 5v14M5 12h14" />
          </svg>
          {t("watchlist")}
        </button>
      </div>
      {status}
      <p className="hidden text-center text-small text-ink-muted lg:block">{t("keyboardHint")}</p>
    </section>
  );
}

/** The film's picture: the wide image, else the poster, else the app's gradient. */
function CardPicture({ card }: { card: SwipeCard }) {
  const backdrop = tmdbImage(card.backdropPath, "w780");
  const poster = tmdbImage(card.posterPath, "w342");
  return (
    <div className="aspect-video w-full overflow-hidden rounded-xl bg-gradient-to-br from-olive via-crimson to-rust">
      {backdrop || poster ? (
        <FadeImage
          src={(backdrop ?? poster)!}
          alt=""
          width={780}
          height={439}
          unoptimized
          draggable={false}
          className={`size-full object-cover ${backdrop ? "" : "object-[center_25%]"}`}
        />
      ) : null}
    </div>
  );
}

function SwipeCardBody({ card, mine }: { card: SwipeCard; mine: number[] }) {
  const t = useTranslations("Swipe");
  const tm = useTranslations("Movie");
  const locale = useLocale();
  const [playing, setPlaying] = useState(false);
  const year = yearOf(card.releaseDate);
  const facts = [
    year ? String(year) : tm("noYear"),
    card.runtime ? tm("runtime", { hours: Math.floor(card.runtime / 60), minutes: card.runtime % 60 }).trim() : null,
  ].filter(Boolean);
  const platforms = platformsFirst(card.platforms, mine);

  const heading = (
    <div className="flex flex-col gap-0.5">
      <h2 id={`swipe-title-${card.id}`} className="font-display text-xl leading-tight font-bold sm:text-h2">
        <Link href={`/movie/${card.id}`} className="text-ink no-underline hover:underline">
          {card.title}
        </Link>
      </h2>
      <p className="line-clamp-1 text-small text-ink-muted">
        {facts.join(" · ")}
        {card.voteAverage > 0 ? (
          <>
            {" · "}
            <span className="text-amber">★ {tm("rating", { value: card.voteAverage })}</span>
          </>
        ) : null}
        {card.genres.length ? ` · ${card.genres.join(", ")}` : null}
      </p>
    </div>
  );

  return (
    <>
      {/* The title sits on the picture, so the card fits a phone's screen with the buttons below it. The
          trailer plays where the picture was, and the title moves under it. */}
      {playing ? null : (
        <div className="relative">
          <CardPicture card={card} />
          <div className="absolute inset-x-0 bottom-0 rounded-b-xl bg-gradient-to-t from-bg via-bg/80 to-transparent px-3 pt-12 pb-2">{heading}</div>
        </div>
      )}
      {card.trailer ? (
        <TrailerPlayer
          trailer={card.trailer}
          title={card.title}
          onOpenChange={setPlaying}
          otherLanguage={
            card.trailer.language && card.trailer.language !== locale
              ? tm("trailerIn", { language: new Intl.DisplayNames([locale], { type: "language" }).of(card.trailer.language) ?? card.trailer.language })
              : null
          }
        />
      ) : (
        <p className="text-small text-ink-muted">{t("noTrailer")}</p>
      )}
      {playing ? heading : null}
      {platforms.length ? (
        <ul aria-label={t("platforms")} className="flex flex-wrap gap-1.5">
          {platforms.map((platform) => (
            <li
              key={platform.id}
              className={`rounded-full border px-2.5 py-0.5 text-small font-semibold ${
                mine.includes(platform.id) ? "border-pistachio bg-pistachio text-on-accent" : "border-border-strong text-ink"
              }`}
            >
              {platform.name}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-small text-ink-muted">{t("noPlatforms")}</p>
      )}
      {card.overview ? <p className="line-clamp-2 text-small sm:line-clamp-4">{card.overview}</p> : null}
    </>
  );
}
