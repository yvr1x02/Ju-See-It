"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "@/i18n/navigation";

/** Results update this long after the last key, so TMDB sees one request per pause, not per letter. */
const debounceMs = 350;
const minLength = 2;

/**
 * The search page's bar: results appear while typing (the page is re-rendered on the server with the new
 * `q`), and without JavaScript it is a plain field of the GET form. The other filters stay in the address.
 */
export function SearchInput({ defaultValue, label, placeholder }: { defaultValue: string; label: string; placeholder: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [value, setValue] = useState(defaultValue);
  const [pending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [focused, setFocused] = useState(false);
  const [shown, setShown] = useState(defaultValue);

  // A link elsewhere (quick search, "Azzera") changed the query: follow it, unless the user is typing here.
  if (shown !== defaultValue) {
    setShown(defaultValue);
    if (!focused) setValue(defaultValue);
  }

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  function onChange(next: string) {
    setValue(next);
    if (timer.current) clearTimeout(timer.current);
    const query = next.trim();
    if (query.length > 0 && query.length < minLength) return;
    timer.current = setTimeout(() => {
      const params = new URLSearchParams(searchParams.toString());
      if (query) params.set("q", query);
      else params.delete("q");
      startTransition(() => router.replace(`${pathname}${params.size ? `?${params}` : ""}`, { scroll: false }));
    }, debounceMs);
  }

  return (
    <input
      id="q"
      name="q"
      type="search"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      aria-label={label}
      aria-busy={pending}
      placeholder={placeholder}
      autoComplete="off"
      className="min-h-12 min-w-0 flex-1 rounded-control border border-border-strong bg-surface px-4 text-ink placeholder:text-ink-muted"
    />
  );
}
