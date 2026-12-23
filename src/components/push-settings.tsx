"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { pushAskedCookieString, wasPushAsked } from "@/lib/push";
import { usePush } from "./use-push";

/** "Notifiche" in Preferenze: on or off for this device, or why they can't be. */
export function PushSettings({ loggedIn }: { loggedIn: boolean }) {
  const t = useTranslations("Push");
  const { status, busy, failed, turnOn, turnOff } = usePush();
  const text = status === "unsupported" ? t("unsupported") : !loggedIn ? t("login") : status === "denied" ? t("denied") : status === "on" ? t("active") : t("hint");
  return (
    <section aria-labelledby="push-title" className="flex flex-col gap-4 rounded-card border border-border bg-surface p-5">
      <h2 id="push-title" className="font-display text-h2 font-semibold">
        {t("title")}
      </h2>
      <p aria-live="polite" className="text-small text-ink-muted">
        {text}
      </p>
      {failed ? (
        <p role="alert" className="text-small font-semibold">
          {t("failed")}
        </p>
      ) : null}
      {loggedIn && (status === "off" || status === "on") ? (
        <div>
          <button type="button" disabled={busy} onClick={status === "on" ? turnOff : turnOn} className={`btn px-6 ${status === "on" ? "btn-outline" : "btn-primary"}`}>
            {status === "on" ? t("off") : t("on")}
          </button>
        </div>
      ) : null}
    </section>
  );
}

/** Opened from its icon on the home screen, not in a browser tab. `navigator.standalone` is Safari's own. */
function isInstalled(): boolean {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

/** The question on the Home of the installed app, until it is answered once. Afterwards it lives in Preferenze. */
export function PushQuestion() {
  const t = useTranslations("Push");
  const { status, busy, failed, turnOn } = usePush();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setOpen(isInstalled() && !wasPushAsked(document.cookie)));
    return () => cancelAnimationFrame(frame);
  }, []);

  if (!open || status !== "off") return null;

  function later() {
    document.cookie = pushAskedCookieString(location.protocol === "https:");
    setOpen(false);
  }

  return (
    <section aria-labelledby="push-question" className="flex max-w-3xl flex-col gap-3 rounded-card border border-border bg-surface p-5">
      <h2 id="push-question" className="font-display text-h2 font-semibold">
        {t("ask")}
      </h2>
      <p className="text-small text-ink-muted">{t("hint")}</p>
      {failed ? (
        <p role="alert" className="text-small font-semibold">
          {t("failed")}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <button type="button" disabled={busy} onClick={turnOn} className="btn btn-primary px-6">
          {t("on")}
        </button>
        <button type="button" disabled={busy} onClick={later} className="btn btn-outline px-6">
          {t("later")}
        </button>
      </div>
    </section>
  );
}
