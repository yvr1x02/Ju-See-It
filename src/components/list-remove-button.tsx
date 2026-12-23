"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import type { ListTab } from "@/lib/list";
import { AccountActionError, sendMovieAction } from "./account-actions";
import { useListEditing } from "./list-edit";
import { useAnnounce } from "./list-status";

// Takes a film out of the list shown. The card then leaves the page: the focus goes to the list's heading
// and the live region says what happened, as in Anime Tracker.
export function ListRemoveButton({ movieId, title, tab }: { movieId: number; title: string; tab: ListTab }) {
  const t = useTranslations("List");
  const router = useRouter();
  const announce = useAnnounce();
  const editing = useListEditing();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  async function remove() {
    setError("");
    try {
      await sendMovieAction(
        movieId,
        tab === "watchlist" ? { action: "watchlist", value: false } : tab === "favorites" ? { action: "favorite", value: false } : { action: "unrate" },
      );
      announce(t(`removed.${tab}`, { title }));
      document.getElementById("list-title")?.focus();
      startTransition(() => router.refresh());
    } catch (cause) {
      setError(cause instanceof AccountActionError && cause.reason === "login" ? t("errorLogin") : t("errorAction"));
    }
  }

  if (!editing) return null;
  return (
    <div className="flex flex-col gap-1">
      {/* A small round button on the poster's corner, so the grid shows films and not a row of buttons. */}
      <button
        type="button"
        onClick={remove}
        disabled={pending}
        // The visible text, then the film: each card's button has its own name.
        aria-label={`${t(`remove.${tab}`)}: ${title}`}
        title={t(`remove.${tab}`)}
        className="absolute top-2 right-2 flex size-11 items-center justify-center rounded-full border border-border-strong bg-bg/85 text-ink backdrop-blur-sm hover:bg-raised disabled:opacity-60 motion-safe:active:scale-95"
      >
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
      {error ? (
        <p role="alert" className="text-small text-amber">
          {error}
        </p>
      ) : null}
    </div>
  );
}
