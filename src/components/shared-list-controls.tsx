"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import { Link, useRouter } from "@/i18n/navigation";
import { sharedListMemberLimit, sharedListMovieLimit, sharedListNameMaxLength, sharedListsPerAccountLimit } from "@/lib/shared-lists";
import { useAnnounce } from "./list-status";
import { movieControl, movieControlOn } from "./movie-control";
import { createSharedList, joinSharedList, leaveSharedList, renewInvite, setInSharedList, SharedActionError, fetchSharedLists } from "./shared-actions";
import { NewListForm } from "./user-list-controls";

// The shared lists in the browser (ADR-0005): every change goes to the server at once, nothing is kept here.

type Translate = ReturnType<typeof useTranslations<"Shared">>;

const limits = { lists: sharedListsPerAccountLimit, members: sharedListMemberLimit, movies: sharedListMovieLimit } as const;

function problem(t: Translate, error: unknown) {
  if (!(error instanceof SharedActionError)) return t("errorAction");
  switch (error.reason) {
    case "login":
      return t("errorLogin");
    case "rateLimit":
      return t("errorRateLimit");
    case "notFound":
      return t("errorNotFound");
    case "notConfigured":
      return t("notConfigured");
    case "limit": {
      const kind = error.kind === "members" || error.kind === "movies" ? error.kind : "lists";
      return t(`errorLimit.${kind}`, { limit: limits[kind] });
    }
    default:
      return t("errorAction");
  }
}

function Problem({ message }: { message: string }) {
  return message ? (
    <p role="alert" className="text-small text-amber">
      {message}
    </p>
  ) : null;
}

/** "Liste condivise": a name, then the new list's page with its invite link. */
export function CreateSharedListForm() {
  const t = useTranslations("Shared");
  const router = useRouter();
  const [error, setError] = useState("");
  return (
    <div className="flex flex-col gap-2">
      <NewListForm
        label={t("create")}
        fieldLabel={t("newLabel")}
        onCreate={async (name) => {
          setError("");
          try {
            const id = await createSharedList(name.slice(0, sharedListNameMaxLength));
            router.push(`/lists/shared/${id}`);
          } catch (cause) {
            setError(problem(t, cause));
          }
        }}
      />
      <Problem message={error} />
    </div>
  );
}

/** The invite link, to copy or send; a new one makes the old one stop working. */
export function InviteLink({ listId, name, url: initialUrl }: { listId: string; name: string; url: string }) {
  const t = useTranslations("Shared");
  const id = useId();
  const [url, setUrl] = useState(initialUrl);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  function say(text: string, isProblem = false) {
    setFailed(isProblem);
    setMessage(text);
  }

  return (
    <section aria-labelledby={`${id}-title`} className="flex flex-col gap-3 rounded-card border border-border bg-surface p-4">
      <h2 id={`${id}-title`} className="font-display text-h3 font-semibold">
        {t("inviteTitle")}
      </h2>
      <p className="text-small text-ink-muted">{t("inviteHelp")}</p>
      <label htmlFor={id} className="text-small font-semibold">
        {t("inviteLabel")}
      </label>
      <input
        id={id}
        readOnly
        value={url}
        onFocus={(event) => event.currentTarget.select()}
        className="min-h-11 w-full min-w-0 rounded-control border border-border-strong bg-bg px-3 text-small text-ink"
      />
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="btn btn-primary px-4 text-small"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(url);
              say(t("copied"));
            } catch {
              say(t("copyFailed"), true);
            }
          }}
        >
          {t("copy")}
        </button>
        {canShare ? (
          <button
            type="button"
            className="btn btn-outline px-4 text-small"
            onClick={() => navigator.share({ title: name, text: t("shareText", { name }), url }).catch(() => {})}
          >
            {t("share")}
          </button>
        ) : null}
        <button
          type="button"
          disabled={busy}
          className="btn btn-outline px-4 text-small"
          onClick={async () => {
            setBusy(true);
            try {
              const code = await renewInvite(listId);
              setUrl((old) => old.replace(/[^/]+$/, code));
              say(t("renewed"));
            } catch (cause) {
              say(problem(t, cause), true);
            } finally {
              setBusy(false);
            }
          }}
        >
          {t("renew")}
        </button>
      </div>
      <p role="status" className={message ? `text-small ${failed ? "text-amber" : "text-ink-muted"}` : "sr-only"}>
        {message}
      </p>
    </section>
  );
}

/** Shared list page: takes one film out; the page then reloads. */
export function SharedListRemoveButton({ listId, movieId, title }: { listId: string; movieId: number; title: string }) {
  const t = useTranslations("Shared");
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
            await setInSharedList(listId, movieId, false);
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
      <Problem message={error} />
    </div>
  );
}

/** Leaving asks once more, in the page, then goes back to the shared lists. */
export function LeaveSharedListButton({ listId, name }: { listId: string; name: string }) {
  const t = useTranslations("Shared");
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!asking) {
    return (
      <button type="button" onClick={() => setAsking(true)} className="btn btn-outline self-start px-4 text-small">
        {t("leave")}
      </button>
    );
  }
  return (
    <div role="group" aria-label={t("leave")} className="flex flex-col gap-3 rounded-card border border-rust bg-surface p-4">
      <p>{t("confirmLeave", { name })}</p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setError("");
            try {
              await leaveSharedList(listId);
              router.push("/lists/shared");
            } catch (cause) {
              setError(problem(t, cause));
              setBusy(false);
            }
          }}
          className="btn btn-primary px-4 text-small"
        >
          {t("confirmLeaveButton")}
        </button>
        <button type="button" disabled={busy} onClick={() => setAsking(false)} className="btn btn-outline px-4 text-small">
          {t("cancel")}
        </button>
      </div>
      <Problem message={error} />
    </div>
  );
}

/** The invite page's button: joins, then opens the list. */
export function JoinSharedListButton({ code }: { code: string }) {
  const t = useTranslations("Shared");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        disabled={busy}
        className="btn btn-primary self-start px-5"
        onClick={async () => {
          setBusy(true);
          setError("");
          try {
            const id = await joinSharedList(code);
            router.push(`/lists/shared/${id}`);
          } catch (cause) {
            setError(problem(t, cause));
            setBusy(false);
          }
        }}
      >
        {t("join.button")}
      </button>
      <Problem message={error} />
    </div>
  );
}

/** Movie page: the shared lists as toggles, like the user's own lists. */
export function MovieSharedLists({ movieId }: { movieId: number }) {
  const t = useTranslations("Shared");
  const client = useQueryClient();
  const key = ["shared-lists", movieId];
  const { data: lists, isPending, isError } = useQuery({ queryKey: key, queryFn: () => fetchSharedLists(movieId), staleTime: 0 });
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  async function toggle(listId: string, name: string, present: boolean) {
    setBusy(listId);
    setFailed(false);
    const before = client.getQueryData<typeof lists>(key);
    client.setQueryData<typeof lists>(key, (old) => old?.map((list) => (list.id === listId ? { ...list, hasMovie: present } : list)));
    try {
      await setInSharedList(listId, movieId, present);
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
    <section aria-labelledby="shared-lists-title" className="flex flex-col gap-2">
      <h2 id="shared-lists-title" className="text-small font-semibold text-ink-muted">
        {t("title")}
      </h2>
      {isPending ? (
        <p className="text-small text-ink-muted">{t("loading")}</p>
      ) : isError ? (
        <p className="text-small text-ink-muted">{t("unavailable")}</p>
      ) : lists.length ? (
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
                {/* Two people: a shared list reads differently from the user's own lists. */}
                <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="shrink-0">
                  <circle cx="9" cy="8" r="3.2" />
                  <path d="M3 19c.6-3.2 3-5 6-5s5.4 1.8 6 5" />
                  <path d="M16 5.2a3 3 0 0 1 0 5.6M18 14.5c1.6.7 2.7 2.3 3 4.5" />
                </svg>
                <span className="truncate">{list.name}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-small text-ink-muted">{t.rich("noneYet", { link: (chunks) => <Link href="/lists/shared">{chunks}</Link> })}</p>
      )}
      <p role="status" className={message ? `text-small ${failed ? "text-amber" : "text-ink-muted"}` : "sr-only"}>
        {message}
      </p>
    </section>
  );
}
