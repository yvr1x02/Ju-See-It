"use client";

import { useLocale, useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";

// Every minute, so the time stays right while the page is open.
function subscribe(update: () => void) {
  const timer = setInterval(update, 15_000);
  return () => clearInterval(timer);
}
const currentMinute = () => Math.floor(Date.now() / 60_000);

// "Se inizi adesso, finisce alle 23:40": the time comes from the browser (its time zone), so the server
// renders nothing and the line appears on hydration.
export function EndsAt({ runtime }: { runtime: number }) {
  const t = useTranslations("Movie");
  const locale = useLocale();
  const minute = useSyncExternalStore(subscribe, currentMinute, () => null);
  if (minute === null) return null;
  const end = new Date((minute + runtime) * 60_000);
  const tomorrow = new Date(end).setHours(0, 0, 0, 0) > new Date(minute * 60_000).setHours(0, 0, 0, 0);
  // Intl directly: next-intl would format in the server's time zone, not the browser's.
  const time = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(end);
  return (
    <p className="flex items-center gap-2 text-small text-ink-muted">
      <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="shrink-0">
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 7.5V12l3 2" />
      </svg>
      <span className="max-sm:hidden">{t("endsAt", { time, tomorrow: tomorrow ? "yes" : "no" })}</span>
      <span className="sm:hidden">{t("endsAtShort", { time, tomorrow: tomorrow ? "yes" : "no" })}</span>
    </p>
  );
}
