import { getTranslations } from "next-intl/server";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { tmdbImage } from "@/lib/tmdb/images";
import type { ProviderGroup } from "@/lib/watch-providers";

const rowClass = "grid grid-cols-[7rem_minmax(0,1fr)] items-baseline gap-3 py-2.5 sm:grid-cols-[9rem_minmax(0,1fr)]";

// The heart of the app (SPEC, section 4): one row for each way to watch it (2026-12-23). Mine first and marked in pistachio, with words, not colour alone.
export async function WhereToWatch({
  groups,
  countryName,
  watchPage,
  hasPlatforms,
  notStreamingNote,
  showtimes = [],
  children,
}: {
  groups: ProviderGroup[];
  countryName: string;
  watchPage: string;
  hasPlatforms: boolean;
  notStreamingNote: string | null;
  /** For a film in cinemas: where to look for the showtimes. */
  showtimes?: { name: string; href: string }[];
  /** The release dates, under the rows. */
  children?: React.ReactNode;
}) {
  const t = await getTranslations("WhereToWatch");
  const movieT = await getTranslations("Movie");
  return (
    <section aria-labelledby="where-title" className="flex scroll-mt-4 flex-col gap-3 sm:max-w-3xl">
      <h2 id="where-title" className="font-display text-h2 font-semibold">
        {t("title", { country: countryName })}
      </h2>
      {groups.length === 0 ? (
        <p className="text-ink-muted">
          {t("none", { country: countryName })}
          {notStreamingNote ? ` ${notStreamingNote}` : ""}
        </p>
      ) : (
        <div className="flex flex-col divide-y divide-border">
          {groups.map((group) => (
            <div key={group.kind} className={rowClass}>
              <h3 className="text-small text-ink-muted">{t(`group.${group.kind}`)}</h3>
              <ul className="flex flex-wrap gap-x-4 gap-y-2">
                {group.providers.map((provider) => {
                  const logo = tmdbImage(provider.logoPath, "w92");
                  return (
                    <li key={provider.id} className={`flex items-center gap-2 text-small font-semibold ${provider.mine ? "text-pistachio" : "text-ink"}`}>
                      {logo ? <Image src={logo} alt="" width={24} height={24} unoptimized className="size-6 rounded-md" /> : null}
                      {provider.mine ? `✓ ${t("mine", { name: provider.name })}` : provider.name}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
      {showtimes.length ? (
        <section aria-labelledby="showtimes-title" className={`${rowClass} border-t border-border`}>
          <h3 id="showtimes-title" className="text-small text-ink-muted">
            {movieT("showtimes")}
          </h3>
          <ul className="flex flex-wrap gap-x-4">
            {showtimes.map((site) => (
              <li key={site.name}>
                <a href={site.href} rel="noopener noreferrer" className="flex min-h-8 items-center text-small font-semibold text-ink underline underline-offset-4">
                  {site.name}
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {children}
      <div className="flex flex-col gap-2 text-small text-ink-muted">
        <p>
          <a href={watchPage} target="_blank" rel="noopener noreferrer" className="font-semibold">
            {t("watchPage")}
            <span className="sr-only"> {t("newTab")}</span>
          </a>
        </p>
        {!hasPlatforms ? (
          <p>
            {t.rich("choosePlatforms", {
              link: (chunks) => <Link href="/settings">{chunks}</Link>,
            })}
          </p>
        ) : null}
      </div>
    </section>
  );
}
