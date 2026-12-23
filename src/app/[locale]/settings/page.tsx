import type { Metadata } from "next";
import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AccountMenu } from "@/components/account-menu";
import { LanguageSwitcher } from "@/components/language-switcher";
import { PushSettings } from "@/components/push-settings";
import { TmdbProblem } from "@/components/tmdb-problem";
import { isDatabaseConfigured } from "@/lib/db/client";
import type { Locale } from "@/lib/locales";
import { getPreferences } from "@/lib/preferences-server";
import { getSession } from "@/lib/session-server";
import { tmdbImage } from "@/lib/tmdb/images";
import { getCountries, getPlatforms, type CountryOption, type PlatformOption } from "@/lib/tmdb/providers";
import { savePlatforms } from "./actions";

export async function generateMetadata({ params }: PageProps<"/[locale]/settings">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Settings" });
  return { title: t("title") };
}

export default async function SettingsPage({ params, searchParams }: PageProps<"/[locale]/settings">) {
  const { locale: rawLocale } = await params;
  const locale = rawLocale as Locale;
  setRequestLocale(locale);
  const saved = (await searchParams).saved;
  const { region, platforms } = await getPreferences();
  const t = await getTranslations("Settings");

  let countries: CountryOption[];
  let options: PlatformOption[];
  try {
    [countries, options] = await Promise.all([getCountries(locale), getPlatforms(region, locale)]);
  } catch (error) {
    return (
      <div className="flex flex-col gap-6">
        <h1 className="font-display text-h1 font-bold">{t("title")}</h1>
        <TmdbProblem error={error} />
      </div>
    );
  }
  const countryName = countries.find((country) => country.code === region)?.name ?? region;

  return (
    <div className="flex max-w-4xl flex-col gap-8">
      <div className="flex flex-col gap-3">
        <h1 className="font-display text-h1 font-bold">{t("title")}</h1>
        {saved === "platforms" ? (
          <p role="status" className="font-semibold text-pistachio">
            {t("savedPlatforms")}
          </p>
        ) : null}
      </div>

      {/* The phone's header has no room for these: they live here (on larger screens they are in the header too). */}
      <section aria-labelledby="account-title" className="flex flex-col gap-4 rounded-card border border-border bg-surface p-5">
        <h2 id="account-title" className="font-display text-h2 font-semibold">
          {t("accountTitle")}
        </h2>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span>{t("tmdbAccount")}</span>
          <AccountMenu />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span>{t("language")}</span>
          <LanguageSwitcher />
        </div>
      </section>

      {isDatabaseConfigured() ? <PushSettings loggedIn={(await getSession()) !== null} /> : null}

      <form action={savePlatforms} className="flex flex-col gap-4 rounded-card border border-border bg-surface p-5">
        <input type="hidden" name="locale" value={locale} />
        <fieldset className="flex flex-col gap-3">
          <legend className="font-display text-h2 font-semibold">{t("platforms", { country: countryName })}</legend>
          <p className="text-small text-ink-muted">{t("platformsHint", { count: platforms.length })}</p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {options.map((platform) => {
              const logo = tmdbImage(platform.logoPath, "w92");
              return (
                <label
                  key={platform.id}
                  className="flex min-h-12 cursor-pointer items-center gap-3 rounded-control border border-border px-3 has-[:checked]:border-pistachio has-[:checked]:bg-raised"
                >
                  <input type="checkbox" name="platform" value={platform.id} defaultChecked={platforms.includes(platform.id)} className="size-5 accent-[#b7c46a]" />
                  {logo ? <Image src={logo} alt="" width={28} height={28} unoptimized className="size-7 rounded" /> : null}
                  <span>{platform.name}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
        <div>
          <button type="submit" className="btn btn-primary px-6">
            {t("savePlatforms")}
          </button>
        </div>
      </form>
      {/* TMDB asks for its notice in an "About" or "Credits" section (its FAQ): here, once, instead of a footer
          on every page (user's choice, 2026-12-14). JustWatch is credited here too, for the platform data,
          and Streaming Availability for the leaving and arrival dates (ADR-0006). */}
      <section aria-labelledby="credits-title" className="flex flex-col gap-1 text-small text-ink-muted">
        <h2 id="credits-title" className="font-semibold text-ink">
          {t("creditsTitle")}
        </h2>
        <p lang="en">
          <a href="https://www.themoviedb.org">TMDB</a> · This product uses the TMDB API but is not endorsed or certified by TMDB.
        </p>
        <p>
          <a href="https://www.justwatch.com">{t("providers")}</a>
        </p>
        <p>
          <a href="https://www.movieofthenight.com/about/api">{t("platformDates")}</a>
        </p>
      </section>
    </div>
  );
}
