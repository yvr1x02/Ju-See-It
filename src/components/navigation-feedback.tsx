"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

// A small spinning ring at the top as soon as a link or a search form is tapped, until the new page arrives:
// pages wait for TMDB on the server, and without it a tap looks like it did nothing.
export function NavigationFeedback() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  // The address the tap started from: once the address on screen is another, the navigation is over.
  const current = `${pathname}?${searchParams}`;
  const [startedAt, setStartedAt] = useState<string | null>(null);
  // A new address on screen ends any navigation, also when it comes back later to where the tap
  // started (back button, bottom bar): without this the bar lit up again there and stayed on.
  const [seen, setSeen] = useState(current);
  if (seen !== current) {
    setSeen(current);
    setStartedAt(null);
  }
  const pending = startedAt === current;

  useEffect(() => {
    const here = () => window.location.pathname + window.location.search;
    const start = () => setStartedAt(`${window.location.pathname}?${new URLSearchParams(window.location.search)}`);
    // Where a link or a form leads is the page already on screen: no navigation will end, so no bar.
    // An address without the language ("/") lands on the same page with it ("/it").
    const isHere = (url: URL) => {
      const target = url.pathname + url.search;
      const locale = document.documentElement.lang;
      return target === here() || `/${locale}${url.pathname === "/" ? "" : url.pathname}${url.search}` === here();
    };

    function onClick(event: MouseEvent) {
      // No check on defaultPrevented: Link and Form prevent the browser's navigation to do their own.
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as Element | null)?.closest?.("a");
      if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname.startsWith("/api/")) return;
      if (isHere(url)) return;
      start();
    }

    function onSubmit(event: SubmitEvent) {
      const form = event.target as HTMLFormElement;
      if (form.method !== "get") return;
      const url = new URL(form.getAttribute("action") ?? "", window.location.href);
      url.search = "";
      new FormData(form, event.submitter).forEach((value, name) => {
        if (typeof value === "string") url.searchParams.append(name, value);
      });
      if (!isHere(url)) start();
    }

    // Back from the browser's page cache: whatever was running is over.
    const reset = () => setStartedAt(null);

    document.addEventListener("click", onClick);
    document.addEventListener("submit", onSubmit);
    window.addEventListener("pageshow", reset);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("submit", onSubmit);
      window.removeEventListener("pageshow", reset);
    };
  }, []);

  // Never stuck: if the navigation fails or is cancelled, the bar goes away by itself.
  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => setStartedAt(null), 8000);
    return () => clearTimeout(timer);
  }, [pending]);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+4.5rem)] z-50 flex justify-center">
      {pending ? <div className="nav-progress" /> : null}
    </div>
  );
}
