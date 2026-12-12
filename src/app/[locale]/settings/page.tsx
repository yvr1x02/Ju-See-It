import type { Metadata } from "next";
import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { TmdbProblem } from "@/components/tmdb-problem";
import type { Locale } from "@/lib/locales";
import { getPreferences } from "@/lib/preferences-server";
import { tmdbImage } from "@/lib/tmdb/images";
import { getCountries, getPlatforms, type CountryOption, type PlatformOption } from "@/lib/tmdb/providers";
import { savePlatforms, saveRegion } from "./actions";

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
  const { region, platforms } = await getPreferences(locale);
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
        {saved === "region" || saved === "platforms" ? (
          <p role="status" className="font-semibold text-pistachio">
            {t(saved === "region" ? "savedRegion" : "savedPlatforms")}
          </p>
        ) : null}
      </div>

      <form action={saveRegion} className="flex flex-col gap-3 rounded-card border border-border bg-surface p-5">
        <input type="hidden" name="locale" value={locale} />
        <label htmlFor="region" className="font-display text-h2 font-semibold">
          {t("country")}
        </label>
        <p id="region-hint" className="text-small text-ink-muted">
          {t("countryHint")}
        </p>
        <div className="flex flex-wrap gap-3">
          <select
            id="region"
            name="region"
            defaultValue={region}
            aria-describedby="region-hint"
            className="min-h-11 min-w-0 flex-1 rounded-control border border-border-strong bg-bg px-3 text-ink sm:max-w-sm"
          >
            {countries.map((country) => (
              <option key={country.code} value={country.code}>
                {country.name}
              </option>
            ))}
          </select>
          <button type="submit" className="min-h-11 rounded-control border border-border-strong px-5 font-semibold text-ink hover:bg-raised">
            {t("saveCountry")}
          </button>
        </div>
      </form>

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
          <button type="submit" className="min-h-11 rounded-control bg-wine px-6 font-semibold text-white hover:brightness-110">
            {t("savePlatforms")}
          </button>
        </div>
      </form>
      <p className="text-small text-ink-muted">{t("privacy")}</p>
    </div>
  );
}
