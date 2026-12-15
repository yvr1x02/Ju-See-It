"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import { Link, useRouter } from "@/i18n/navigation";
import { listNameMaxLength } from "@/lib/user-lists";
import { AccountActionError, createUserList, deleteUserList, fetchUserLists, setInUserList } from "./account-actions";
import { useAnnounce } from "./list-status";
import { movieControl, movieControlOn } from "./movie-control";

type Translate = ReturnType<typeof useTranslations<"Lists">>;

function problem(t: Translate, error: unknown) {
  if (error instanceof AccountActionError && error.reason === "login") return t("errorLogin");
  if (error instanceof AccountActionError && error.reason === "rateLimit") return t("errorRateLimit");
  return t("errorAction");
}

/** A name field and a button, for a new list (also a shared one). */
export function NewListForm({ label, fieldLabel, onCreate }: { label: string; fieldLabel?: string; onCreate: (name: string) => Promise<void> }) {
  const t = useTranslations("Lists");
  const id = useId();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={async (event) => {
        event.preventDefault();
        if (!name.trim() || busy) return;
        setBusy(true);
        try {
          await onCreate(name.trim());
          setName("");
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="flex min-w-0 flex-1 basis-48 flex-col gap-1">
        <label htmlFor={id} className="text-small font-semibold">
          {fieldLabel ?? t("newLabel")}
        </label>
        <input
          id={id}
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={listNameMaxLength}
          required
          enterKeyHint="done"
          className="min-h-11 rounded-control border border-border-strong bg-bg px-3 text-ink"
        />
      </div>
      <button type="submit" disabled={busy || !name.trim()} className="btn btn-primary px-4 text-small">
        {label}
      </button>
    </form>
  );
}

/** "Le tue liste" page: create a list, then open it. */
export function CreateListForm() {
  const t = useTranslations("Lists");
  const locale = useLocale();
  const router = useRouter();
  const [error, setError] = useState("");
  return (
    <div className="flex flex-col gap-2">
      <NewListForm
        label={t("create")}
        onCreate={async (name) => {
          setError("");
          try {
            const list = await createUserList(name, locale);
            router.push(`/lists/${list.id}`);
          } catch (cause) {
            setError(problem(t, cause));
          }
        }}
      />
      {error ? (
        <p role="alert" className="text-small text-amber">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Movie page: the user's lists as toggles, pressed when the film is in the list. A tap changes it at once
 * and goes back if TMDB refuses. New lists are made only on "Le tue liste" (user's choice, 2026-12-14).
 */
export function MovieUserLists({ movieId }: { movieId: number }) {
  const t = useTranslations("Lists");
  const client = useQueryClient();
  const key = ["user-lists", movieId];
  const { data: lists, isPending, isError } = useQuery({ queryKey: key, queryFn: () => fetchUserLists(movieId), staleTime: 0 });
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<number | null>(null);

  async function toggle(listId: number, name: string, present: boolean) {
    setBusy(listId);
    setFailed(false);
    const before = client.getQueryData<typeof lists>(key);
    client.setQueryData<typeof lists>(key, (old) => old?.map((list) => (list.id === listId ? { ...list, hasMovie: present } : list)));
    try {
      await setInUserList(listId, movieId, present);
      setMessage(present ? t("added", { name }) : t("removedFrom", { name }));
    } catch (cause) {
      client.setQueryData(key, before);
      setFailed(true);
      setMessage(problem(t, cause));
    } finally {
      setBusy(null);
    }
  }

  return (
    <section aria-labelledby="user-lists-title" className="flex flex-col gap-2">
      <h2 id="user-lists-title" className="sr-only">
        {t("title")}
      </h2>
      {isPending ? (
        <p className="text-small text-ink-muted">{t("loading")}</p>
      ) : isError ? (
        <p className="text-small text-ink-muted">{t("unavailable")}</p>
      ) : (
        <>
          {/* Lists are made on "Le tue liste": here only the film goes in or out. */}
          {lists.length ? (
            <>
              <ul className="grid grid-cols-2 gap-2">
                {lists.map((list) => (
                  <li key={list.id}>
                    <button
                      type="button"
                      aria-pressed={list.hasMovie === true}
                      disabled={busy === list.id}
                      onClick={() => toggle(list.id, list.name, !list.hasMovie)}
                      className={`${movieControl} w-full ${list.hasMovie ? movieControlOn : ""}`}
                    >
                      {/* A list mark, so a list reads as a list next to "Da vedere" and "Preferito". */}
                      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="shrink-0">
                        {list.hasMovie ? <path d="M4 7h11M4 12h8M4 17h6M14 16l2.5 2.5L21 13" /> : <path d="M4 7h11M4 12h11M4 17h7M18 14v6M15 17h6" />}
                      </svg>
                      <span className="truncate">{list.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-small text-ink-muted">{t.rich("noListsYet", { link: (chunks) => <Link href="/lists">{chunks}</Link> })}</p>
          )}
        </>
      )}
      <p role="status" className={message ? `text-small ${failed ? "text-amber" : "text-ink-muted"}` : "sr-only"}>
        {message}
      </p>
    </section>
  );
}

/** List page: takes one film out; the page then reloads from TMDB. */
export function UserListRemoveButton({ listId, movieId, title }: { listId: number; movieId: number; title: string }) {
  const t = useTranslations("Lists");
  const router = useRouter();
  const announce = useAnnounce();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        disabled={pending}
        aria-label={`${t("remove")}: ${title}`}
        onClick={async () => {
          setError("");
          try {
            await setInUserList(listId, movieId, false);
            announce(t("removed", { title }));
            document.getElementById("list-title")?.focus();
            startTransition(() => router.refresh());
          } catch (cause) {
            setError(problem(t, cause));
          }
        }}
        className="min-h-11 self-start rounded-full border border-border-strong px-3 text-small font-semibold text-ink hover:bg-raised disabled:opacity-60"
      >
        {t("remove")}
      </button>
      {error ? (
        <p role="alert" className="text-small text-amber">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Deleting a list asks once more, in the page (no browser dialog), then goes back to all the lists. */
export function DeleteUserListButton({ listId, name }: { listId: number; name: string }) {
  const t = useTranslations("Lists");
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!asking) {
    return (
      <button type="button" onClick={() => setAsking(true)} className="btn btn-outline self-start px-4 text-small">
        {t("delete")}
      </button>
    );
  }
  return (
    <div role="group" aria-label={t("delete")} className="flex flex-col gap-3 rounded-card border border-rust bg-surface p-4">
      <p>{t("confirmDelete", { name })}</p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setError("");
            try {
              await deleteUserList(listId);
              router.push("/lists");
            } catch (cause) {
              setError(problem(t, cause));
              setBusy(false);
            }
          }}
          className="btn btn-primary px-4 text-small"
        >
          {t("confirm")}
        </button>
        <button type="button" disabled={busy} onClick={() => setAsking(false)} className="btn btn-outline px-4 text-small">
          {t("cancel")}
        </button>
      </div>
      {error ? (
        <p role="alert" className="text-small text-amber">
          {error}
        </p>
      ) : null}
    </div>
  );
}
