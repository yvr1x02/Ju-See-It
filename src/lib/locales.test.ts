import { describe, expect, it } from "vitest";
import { defaultLocale, defaultRegion, isLocale, locales, tmdbLanguage } from "./locales";

describe("locales", () => {
  it("has Italian as the default", () => {
    expect(defaultLocale).toBe("it");
  });

  it("recognises only the four interface languages", () => {
    expect(locales.every(isLocale)).toBe(true);
    expect(isLocale("fr")).toBe(false);
    expect(isLocale("IT")).toBe(false);
  });

  it("maps every language to a TMDB language and a default country", () => {
    for (const locale of locales) {
      expect(tmdbLanguage[locale]).toMatch(/^[a-z]{2}-[A-Z]{2}$/);
      expect(defaultRegion[locale]).toMatch(/^[A-Z]{2}$/);
    }
    expect(tmdbLanguage.pl).toBe("pl-PL");
    expect(defaultRegion.it).toBe("IT");
  });
});
