"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { useRef, useState, type ReactNode } from "react";

export type ViewerImage = { src: string; alt: string; width: number; height: number };

// A picture that opens full screen on a tap. A native modal <dialog>: it keeps the focus inside, closes with
// Esc and gives the focus back to the picture. With more than one image they sit side by side and snap:
// swipe on the phone, arrows on the computer. The large images are asked for only when the viewer opens.
export function ImageViewer({ images, label, children }: { images: ViewerImage[]; label: string; children: ReactNode }) {
  const t = useTranslations("ImageViewer");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const stripRef = useRef<HTMLUListElement>(null);
  const [opened, setOpened] = useState(false);
  const [current, setCurrent] = useState(0);

  function open() {
    setOpened(true);
    setCurrent(0);
    dialogRef.current?.showModal();
    stripRef.current?.scrollTo({ left: 0 });
  }

  function close() {
    dialogRef.current?.close();
  }

  function go(index: number) {
    const strip = stripRef.current;
    if (!strip) return;
    strip.scrollTo({ left: index * strip.clientWidth, behavior: "smooth" });
  }

  const several = images.length > 1;

  return (
    <>
      <button
        type="button"
        onClick={open}
        aria-haspopup="dialog"
        aria-label={label}
        className="group relative block w-full cursor-zoom-in rounded-xl"
      >
        {children}
        {/* Only a mark: the whole picture is the button, so it can stay small and out of the way. */}
        <span
          aria-hidden="true"
          className="absolute right-1.5 bottom-1.5 flex size-6 items-center justify-center rounded-full bg-bg/70 text-ink opacity-90 backdrop-blur-sm transition-opacity group-hover:opacity-100"
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
            <path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" />
          </svg>
        </span>
      </button>

      <dialog
        ref={dialogRef}
        aria-label={label}
        className="m-0 h-dvh max-h-none w-screen max-w-none bg-transparent p-0 text-ink backdrop:bg-black/95 backdrop:backdrop-blur-md"
        onClick={(event) => {
          if (event.target === event.currentTarget || (event.target as HTMLElement).dataset.backdrop) close();
        }}
      >
        {opened ? (
          <div className="relative h-full w-full">
            <ul
              ref={stripRef}
              aria-label={label}
              className="flex h-full w-full snap-x snap-mandatory overflow-x-auto overscroll-contain [scrollbar-width:none]"
              onScroll={(event) => {
                const strip = event.currentTarget;
                setCurrent(Math.round(strip.scrollLeft / strip.clientWidth));
              }}
            >
              {images.map((image, index) => (
                <li
                  key={image.src}
                  data-backdrop="true"
                  aria-label={several ? t("position", { position: index + 1, total: images.length }) : undefined}
                  className="flex h-full w-full shrink-0 snap-center items-center justify-center p-4 pt-16 pb-[calc(env(safe-area-inset-bottom)+4rem)]"
                >
                  <Image
                    src={image.src}
                    alt={image.alt}
                    width={image.width}
                    height={image.height}
                    unoptimized
                    className="h-auto max-h-full w-auto max-w-full rounded-lg object-contain shadow-[0_12px_48px_rgb(0_0_0/0.7)]"
                  />
                </li>
              ))}
            </ul>

            <button
              type="button"
              onClick={close}
              aria-label={t("close")}
              className="absolute top-[calc(env(safe-area-inset-top)+0.75rem)] right-3 flex size-11 items-center justify-center rounded-full bg-surface/80 text-ink backdrop-blur-sm hover:bg-raised"
            >
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>

            {several ? (
              <>
                <button
                  type="button"
                  onClick={() => go(current - 1)}
                  disabled={current === 0}
                  aria-label={t("previous")}
                  className="absolute top-1/2 left-3 hidden size-11 -translate-y-1/2 items-center justify-center rounded-full bg-surface/80 text-ink backdrop-blur-sm hover:bg-raised disabled:opacity-30 sm:flex"
                >
                  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M15 5l-7 7 7 7" />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => go(current + 1)}
                  disabled={current === images.length - 1}
                  aria-label={t("next")}
                  className="absolute top-1/2 right-3 hidden size-11 -translate-y-1/2 items-center justify-center rounded-full bg-surface/80 text-ink backdrop-blur-sm hover:bg-raised disabled:opacity-30 sm:flex"
                >
                  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M9 5l7 7-7 7" />
                  </svg>
                </button>
                <p
                  aria-hidden="true"
                  className="absolute bottom-[calc(env(safe-area-inset-bottom)+1rem)] left-1/2 flex -translate-x-1/2 gap-2"
                >
                  {images.map((image, index) => (
                    <span key={image.src} className={`size-2 rounded-full ${index === current ? "bg-ink" : "bg-ink/30"}`} />
                  ))}
                </p>
              </>
            ) : null}
          </div>
        ) : null}
      </dialog>
    </>
  );
}
