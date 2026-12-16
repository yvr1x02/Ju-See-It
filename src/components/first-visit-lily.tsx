"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { hasBeenWelcomed, welcomedCookie } from "@/lib/welcome";

/** How long the splash (splash.tsx) stays before the lily comes in. */
const afterSplash = 1300;

// The first time the app is opened on a device, after the splash, a 3D lily opens up (a gift for Julia,
// 2026-12-16). A native modal <dialog>: focus inside, Esc closes. Once closed, a cookie keeps it from coming back.
// three.js is downloaded only here, only that once: every other visit never loads it.
export function FirstVisitLily() {
  const t = useTranslations("Welcome");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (hasBeenWelcomed(document.cookie)) return;
    const splashShown = document.documentElement.dataset.splash !== "off";
    const timer = window.setTimeout(() => setOpen(true), splashShown ? afterSplash : 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!open) return;
    dialogRef.current?.showModal();
    let disposed = false;
    let dispose: (() => void) | undefined;
    const motion = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    import("./lily-scene")
      .then(({ mountLily }) => {
        if (disposed || !canvasRef.current) return;
        dispose = mountLily(canvasRef.current, { motion }).dispose;
      })
      // Without WebGL the greeting stays, only without the flower.
      .catch(() => {});
    return () => {
      disposed = true;
      dispose?.();
    };
  }, [open]);

  function close() {
    document.cookie = welcomedCookie(location.protocol === "https:");
    dialogRef.current?.close();
    setOpen(false);
  }

  if (!open) return null;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="welcome-title"
      aria-describedby="welcome-text"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      className="welcome m-0 flex h-dvh max-h-none w-screen max-w-none flex-col bg-transparent p-0 text-ink backdrop:bg-bg"
    >
      <canvas ref={canvasRef} aria-hidden="true" className="min-h-0 w-full flex-1" />
      <div className="mx-auto flex w-full max-w-md flex-col items-center gap-3 px-6 pt-2 pb-[max(2rem,env(safe-area-inset-bottom))] text-center">
        <h2 id="welcome-title" className="font-display text-h2 font-semibold">
          {t("title")}
        </h2>
        <p id="welcome-text" className="text-ink-muted">
          {t("text")}
        </p>
        <button type="button" autoFocus onClick={close} className="btn btn-primary mt-2 min-w-40">
          {t("enter")}
        </button>
      </div>
    </dialog>
  );
}
