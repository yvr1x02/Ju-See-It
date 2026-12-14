"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { scrollToTop } from "./site-nav";

// On long pages (lists, search results, releases), a button to go back to the top, once you are
// more than a screen and a half down. Above the bottom bar on the phone.
export function BackToTop() {
  const t = useTranslations("Layout");
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const update = () => setVisible(window.scrollY > window.innerHeight * 1.5);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  if (!visible) return null;
  return (
    <button
      type="button"
      onClick={() => {
        scrollToTop();
        document.getElementById("content")?.focus({ preventScroll: true });
      }}
      aria-label={t("backToTop")}
      className="back-to-top fixed right-4 bottom-[calc(4.5rem+max(0.5rem,env(safe-area-inset-bottom)))] z-20 flex size-12 items-center justify-center rounded-full border border-border-strong bg-raised text-ink shadow-lg transition-transform motion-safe:active:scale-90 lg:bottom-6"
    >
      <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 19V5M5 12l7-7 7 7" />
      </svg>
    </button>
  );
}
