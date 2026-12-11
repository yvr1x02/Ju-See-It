"use client";

import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";
import { dayPart } from "@/lib/greeting";
import { useAccount } from "./use-account";

const noSubscription = () => () => {};

// The hour comes from the browser, so the greeting follows the visitor's time zone. The server, which can't
// know it, renders a neutral greeting that the browser replaces on hydration without a mismatch.
// With the login, the name of the TMDB account: "Buonasera, Julia" (SPEC, Home).
export function Greeting() {
  const t = useTranslations("Home.greeting");
  const { data } = useAccount();
  const hour = useSyncExternalStore(
    noSubscription,
    () => new Date().getHours(),
    () => null,
  );
  const part = hour === null ? "neutral" : dayPart(hour);
  const name = data?.loggedIn ? data.name : "";
  return <>{name ? t("withName", { part, name }) : t("plain", { part })}</>;
}
