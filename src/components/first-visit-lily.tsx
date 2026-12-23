"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { christmasSeenCookie, lilyToShow, welcomedCookie } from "@/lib/welcome";

/** Added to any address of the app, shows the Christmas lily again. It never counts as seen. */
const christmasPreview = "#natale";

/** How long the splash (splash.tsx) stays before the lily comes in. */
const afterSplash = 1300;

// The first time the app is opened on a device, after the splash, a 3D lily opens up (a gift for Julia,
// 2026-12-16). A native modal <dialog>: focus inside, Esc closes. Once closed, a cookie keeps it from coming back.
// It comes back once in the snow, for Christmas 2026, also to who has already seen it.
// three.js is downloaded only here, only those times: every other visit never loads it.
export function FirstVisitLily() {
  const t = useTranslations("Welcome");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [lily, setLily] = useState<"welcome" | "christmas" | null>(null);

  useEffect(() => {
    const next = location.hash === christmasPreview ? "christmas" : lilyToShow(document.cookie);
    if (!next) return;
    const splashShown = document.documentElement.dataset.splash !== "off";
    const timer = window.setTimeout(() => setLily(next), splashShown ? afterSplash : 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!lily) return;
    dialogRef.current?.showModal();
    // The focus starts on the greeting (read first), without a ring around the close button on the phone.
    titleRef.current?.focus();
    let disposed = false;
    let dispose: (() => void) | undefined;
    const motion = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    import("./lily-scene")
      .then(({ mountLily }) => {
        if (disposed || !canvasRef.current) return;
        dispose = mountLily(canvasRef.current, { motion, christmas: lily === "christmas" }).dispose;
      })
      // Without WebGL the greeting stays, only without the flower.
      .catch(() => {});
    return () => {
      disposed = true;
      dispose?.();
    };
  }, [lily]);

  function close() {
    const secure = location.protocol === "https:";
    document.cookie = welcomedCookie(secure);
    if (lily === "christmas" && location.hash !== christmasPreview) document.cookie = christmasSeenCookie(secure);
    dialogRef.current?.close();
    setLily(null);
  }

  if (!lily) return null;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="welcome-title"
      data-lily={lily}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      // A tap anywhere closes it too: the only words on the screen are the greeting.
      onClick={close}
      className="welcome m-0 flex h-dvh max-h-none w-screen max-w-none flex-col bg-transparent p-0 text-ink backdrop:bg-bg"
    >
      <button
        type="button"
        onClick={close}
        aria-label={t("close")}
        className="absolute top-[max(1rem,env(safe-area-inset-top))] right-4 z-10 flex size-11 items-center justify-center rounded-full bg-bg/40 text-ink-muted backdrop-blur-sm hover:text-ink"
      >
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
      <canvas ref={canvasRef} aria-hidden="true" className="min-h-0 w-full flex-1" />
      <h2
        ref={titleRef}
        id="welcome-title"
        tabIndex={-1}
        className="outline-none px-6 pt-2 pb-[max(2.5rem,env(safe-area-inset-bottom))] text-center font-display text-h2 font-semibold italic"
      >
        {t("title")}
      </h2>
    </dialog>
  );
}
