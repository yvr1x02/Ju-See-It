"use client";

import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import type { QuickSearchItem } from "@/app/api/search/route";
import { useRouter } from "@/i18n/navigation";
import { addRecent, useRecent } from "./recent-items";

const minLength = 2;
const debounceMs = 300;

function useDebounced(value: string): string {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), debounceMs);
    return () => clearTimeout(timer);
  }, [value]);
  return debounced;
}

class QuickSearchError extends Error {
  constructor(readonly retryAfter: number | null | "unavailable") {
    super("quick search failed");
  }
}

async function fetchItems(q: string, locale: string): Promise<QuickSearchItem[]> {
  const response = await fetch(`/api/search?${new URLSearchParams({ q, locale })}`);
  if (response.status === 429) {
    const body = (await response.json().catch(() => ({}))) as { retryAfter?: number | null };
    throw new QuickSearchError(body.retryAfter ?? null);
  }
  if (!response.ok) throw new QuickSearchError("unavailable");
  return ((await response.json()) as { items: QuickSearchItem[] }).items;
}

// Quick search (SPEC, section 2): ⌘K / Ctrl+K or the header button, results while typing, arrows and Enter.
const noSubscription = () => () => {};

// A native modal <dialog> keeps the focus inside and closes with Esc, giving the focus back to the opener.
export function QuickSearch() {
  const t = useTranslations("QuickSearch");
  const locale = useLocale();
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inBrowser = useSyncExternalStore(noSubscription, () => true, () => false);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listId = useId();
  const anchorRef = useRef<HTMLSpanElement>(null);
  // Once the header has scrolled away, the button stays in the top corner (2026-12-16): the search
  // is always one tap away, without a second button.
  const [floating, setFloating] = useState(false);
  const recent = useRecent();
  const debounced = useDebounced(query.trim());
  const enabled = debounced.length >= minLength;

  const { data, error, isFetching } = useQuery({
    queryKey: ["quick-search", locale, debounced],
    queryFn: () => fetchItems(debounced, locale),
    enabled,
  });
  const items = enabled ? (data ?? []) : [];
  // The last option opens the full results page.
  const typing = query.trim().length > 0;
  const options = [
    ...(typing ? [] : recent).map((item) => ({ key: `recent-${item.type}-${item.id}`, href: `/${item.type}/${item.id}`, item })),
    ...items.map((item) => ({ key: `${item.type}-${item.id}`, href: `/${item.type}/${item.id}`, item })),
    ...(query.trim().length >= minLength
      ? [{ key: "all", href: `/search?${new URLSearchParams({ q: query.trim() })}`, item: null }]
      : []),
    // Before typing, the way to the genres and the filters: on the phone the search page has no other link.
    ...(typing ? [] : [{ key: "browse", href: "/search", item: null }]),
  ];

  function open() {
    dialogRef.current?.showModal();
    inputRef.current?.select();
  }

  function close() {
    dialogRef.current?.close();
  }

  function go(href: string, item: QuickSearchItem | null) {
    close();
    if (item) addRecent(item);
    setQuery("");
    router.push(href);
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (dialogRef.current?.open) close();
        else open();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    const anchor = anchorRef.current;
    if (!anchor) return;
    const observer = new IntersectionObserver(([entry]) => setFloating(!entry.isIntersecting));
    observer.observe(anchor);
    return () => observer.disconnect();
  }, []);

  let status = "";
  if (enabled && error instanceof QuickSearchError) {
    status =
      error.retryAfter === "unavailable"
        ? t("unavailable")
        : error.retryAfter
          ? t("rateLimitSeconds", { seconds: error.retryAfter })
          : t("rateLimit");
  } else if (enabled && !isFetching && data) {
    status = t("count", { count: items.length });
  } else if (query.trim().length > 0 && query.trim().length < minLength) {
    status = t("tooShort", { count: minLength });
  }

  const activeIndex = Math.min(active, Math.max(options.length - 1, 0));

  return (
    <>
      {/* The anchor keeps the button's place in the header while it floats. */}
      <span ref={anchorRef} className="flex min-h-11 min-w-11">
      <button
        type="button"
        onClick={open}
        aria-haspopup="dialog"
        aria-keyshortcuts="Meta+K Control+K"
        data-floating={floating || undefined}
        className="quick-search-button flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full border border-border-strong bg-surface px-3 text-small text-ink-muted hover:bg-raised data-floating:fixed data-floating:top-[max(0.75rem,env(safe-area-inset-top))] data-floating:right-[max(1rem,env(safe-area-inset-right))] data-floating:z-30 data-floating:size-12 data-floating:bg-raised data-floating:px-0 data-floating:text-ink data-floating:shadow-lg motion-safe:data-floating:animate-[nav-appear_180ms_ease-out] sm:px-4"
      >
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-3.5-3.5" />
        </svg>
        <span className={floating ? "sr-only" : "sr-only text-ink sm:not-sr-only"}>{t("button")}</span>
        <kbd aria-hidden="true" className={floating ? "hidden" : "hidden rounded border border-border px-1.5 text-xs sm:inline"}>
          ⌘K
        </kbd>
      </button>
      </span>

      {/* In the body, not in the header: on the phone the search page hides the header, and Ctrl+K still works there. */}
      {inBrowser ? createPortal(<dialog
        ref={dialogRef}
        aria-label={t("title")}
        className="mx-auto mt-[10vh] w-[min(40rem,calc(100vw-2rem))] rounded-card border border-border bg-surface p-0 text-ink backdrop:bg-black/70"
        onClick={(event) => {
          if (event.target === dialogRef.current) close();
        }}
      >
        <div className="flex flex-col gap-3 p-4">
          <label htmlFor={`${listId}-input`} className="sr-only">
            {t("label")}
          </label>
          <input
            ref={inputRef}
            id={`${listId}-input`}
            type="search"
            role="combobox"
            aria-expanded={options.length > 0}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={options.length ? `${listId}-${options[activeIndex].key}` : undefined}
            autoComplete="off"
            placeholder={t("placeholder")}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown" && options.length) {
                event.preventDefault();
                setActive((activeIndex + 1) % options.length);
              } else if (event.key === "ArrowUp" && options.length) {
                event.preventDefault();
                setActive((activeIndex - 1 + options.length) % options.length);
              } else if (event.key === "Enter" && options.length) {
                event.preventDefault();
                go(options[activeIndex].href, options[activeIndex].item);
              }
            }}
            className="min-h-12 w-full rounded-control border border-border-strong bg-bg px-4 text-ink placeholder:text-ink-muted"
          />
          <p role="status" className="min-h-5 text-small text-ink-muted">
            {status || (!typing && recent.length ? t("recent") : "")}
          </p>
          <ul id={listId} role="listbox" aria-label={t("results")} className="flex max-h-[60vh] flex-col gap-1 overflow-y-auto">
            {options.map((option, index) => (
              <li
                key={option.key}
                id={`${listId}-${option.key}`}
                role="option"
                aria-selected={index === activeIndex}
                onClick={() => go(option.href, option.item)}
                onMouseMove={() => setActive(index)}
                className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-lg px-3 py-2 ${index === activeIndex ? "bg-raised outline-2 outline-pistachio" : ""}`}
              >
                {option.item ? (
                  <>
                    {option.item.image ? (
                      <Image src={option.item.image} alt="" width={36} height={54} unoptimized className="h-[54px] w-9 rounded object-cover" />
                    ) : (
                      <span aria-hidden="true" className="h-[54px] w-9 rounded bg-crimson" />
                    )}
                    <span className="flex flex-col">
                      <span className="font-semibold">{option.item.title}</span>
                      <span className="text-small text-ink-muted">
                        {option.item.type === "movie"
                          ? option.item.year
                            ? t("movieYear", { year: String(option.item.year) })
                            : t("movie")
                          : t("person")}
                      </span>
                    </span>
                  </>
                ) : (
                  <span className="font-semibold text-fuchsia">{option.key === "browse" ? t("browse") : t("allResults", { query: query.trim() })}</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      </dialog>, document.body) : null}
    </>
  );
}
