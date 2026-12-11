import { defineRouting } from "next-intl/routing";
import { defaultLocale, locales } from "@/lib/locales";

// The language is the first segment of every address (ADR-0004): /it/..., /en/..., /pl/..., /es/...
export const routing = defineRouting({
  locales,
  defaultLocale,
  localePrefix: "always",
  localeCookie: { name: "lang", maxAge: 60 * 60 * 24 * 365 },
});
