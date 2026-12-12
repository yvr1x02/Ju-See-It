"use client";

import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";
import { dayPart } from "@/lib/greeting";

const noSubscription = () => () => {};

// The hour comes from the browser, so the greeting follows the visitor's time zone. The server, which can't
// know it, renders a neutral greeting that the browser replaces on hydration without a mismatch.
export function Greeting({ name }: { name?: string }) {
  const t = useTranslations("Home.greeting");
  const hour = useSyncExternalStore(
    noSubscription,
    () => new Date().getHours(),
    () => null,
  );
  const part = hour === null ? "neutral" : dayPart(hour);
  return <>{name ? t("withName", { part, name }) : t("plain", { part })}</>;
}
