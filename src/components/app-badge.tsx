"use client";

import { useEffect } from "react";

// Opening the app, or coming back to it, clears the number on its icon and the notifications still showing (ADR-0009).
async function clearNotifications() {
  if ("clearAppBadge" in navigator) await navigator.clearAppBadge();
  const registration = await navigator.serviceWorker?.getRegistration();
  for (const notification of (await registration?.getNotifications?.()) ?? []) notification.close();
}

export function AppBadge() {
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") clearNotifications().catch(() => {});
    };
    onVisible();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);
  return null;
}
