"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { readResume, resumeCookieString } from "@/lib/resume";

/** How long a page may take to grow tall enough (lists wait for TMDB) before giving up. */
const restoreTimeout = 5000;

const here = () => window.location.pathname + window.location.search;

function save() {
  document.cookie = resumeCookieString({ path: here(), y: window.scrollY }, window.location.protocol === "https:");
}

// "Pick up where you were" (src/lib/resume.ts): remembers the page on screen and how far down it is,
// and at the start of a session, once the proxy has brought you back to that page, scrolls to the same point.
// Nothing is shown: it only moves the page, like the browser does going back.
export function ResumePosition() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const restoring = useRef(false);

  // Once per full load, before anything is saved: the saved point is the one of the last session.
  useEffect(() => {
    // The splash script (splash.tsx) marks every load after the first one of the session.
    const sessionStart = document.documentElement.dataset.splash !== "off";
    const point = readResume(document.cookie);
    if (!sessionStart || !point || point.path !== here() || point.y <= 0) return;

    restoring.current = true;
    const startedAt = performance.now();
    let frame = 0;
    const stop = () => {
      restoring.current = false;
      cancelAnimationFrame(frame);
      for (const type of ["wheel", "touchstart", "keydown", "pointerdown"]) window.removeEventListener(type, stop);
    };
    // Whatever you do first wins over the restore.
    for (const type of ["wheel", "touchstart", "keydown", "pointerdown"]) window.addEventListener(type, stop, { passive: true });
    const step = () => {
      const room = document.documentElement.scrollHeight - window.innerHeight;
      const timedOut = performance.now() - startedAt > restoreTimeout;
      if (room >= point.y || timedOut) {
        window.scrollTo({ top: Math.min(point.y, Math.max(0, room)), behavior: "instant" });
        stop();
        save();
        return;
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return stop;
  }, []);

  // Every new page, once the router has put it at its place.
  useEffect(() => {
    if (restoring.current) return;
    const frame = requestAnimationFrame(save);
    return () => cancelAnimationFrame(frame);
  }, [pathname, searchParams]);

  // The point in the page: shortly after scrolling stops, and when the app goes to the background,
  // which on the phone is often the last moment before it is closed.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onScroll = () => {
      if (restoring.current) return;
      clearTimeout(timer);
      timer = setTimeout(save, 250);
    };
    const onHide = () => {
      if (!restoring.current && document.visibilityState === "hidden") save();
    };
    const onLeave = () => {
      if (!restoring.current) save();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onLeave);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onLeave);
    };
  }, []);

  return null;
}
