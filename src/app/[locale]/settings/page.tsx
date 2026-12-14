import type { Metadata } from "next";
import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AccountMenu } from "@/components/account-menu";
import { LanguageSwitcher } from "@/components/language-switcher";
import { TmdbProblem } from "@/components/tmdb-problem";
import type { Locale } from "@/lib/locales";
import { getPreferences } from "@/lib/preferences-server";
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
        <p className="text-ink-muted">{t("intro")}</p>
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

      <form action={savePlatforms} className="flex flex-col gap-4 rounded-card border border-border bg-surface p-5">
        <input type="hidden" name="locale" value={locale} />
        <fieldset className="flex flex-col gap-3">
          <legend className="font-display text-h2 font-semibold">{t("platforms", { country: countryName })}</legend>
          <p className="text-small text-ink-muted">{t("platformsHint", { count: platforms.length })}</p>
          {/* Each platform a tile with its logo; the checkbox stays for keyboards and screen readers. */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {options.map((platform) => {
              const logo = tmdbImage(platform.logoPath, "w92");
              return (
                <label
                  key={platform.id}
                  className="relative flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-card border border-border p-3 text-center text-small font-semibold hover:bg-raised has-[:checked]:border-pistachio has-[:checked]:bg-raised has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-pistachio"
                >
                  <input type="checkbox" name="platform" value={platform.id} defaultChecked={platforms.includes(platform.id)} className="peer absolute inset-0 size-full cursor-pointer appearance-none rounded-card opacity-0" />
                  {logo ? (
                    <Image src={logo} alt="" width={48} height={48} unoptimized className="size-12 rounded-xl" />
                  ) : (
                    <span aria-hidden="true" className="flex size-12 items-center justify-center rounded-xl bg-raised font-display text-xl">
                      {platform.name.charAt(0)}
                    </span>
                  )}
                  <span>{platform.name}</span>
                  <span aria-hidden="true" className="absolute top-2 right-2 hidden size-6 items-center justify-center rounded-full bg-pistachio text-on-accent peer-checked:flex">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M5 12.5l4.5 4.5L19 7.5" />
                    </svg>
                  </span>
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
          on every page (user's choice, 2026-12-14). JustWatch is credited here too, for the platform data. */}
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
      </section>
    </div>
  );
}
