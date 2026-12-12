import { getTranslations } from "next-intl/server";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { tmdbImage } from "@/lib/tmdb/images";
import type { ProviderGroup } from "@/lib/watch-providers";

// The heart of the app (SPEC, section 4). Mine first and marked in pistachio, with words, not colour alone.
export async function WhereToWatch({
  groups,
  countryName,
  watchPage,
  hasPlatforms,
  notStreamingNote,
}: {
  groups: ProviderGroup[];
  countryName: string;
  watchPage: string;
  hasPlatforms: boolean;
  notStreamingNote: string | null;
}) {
  const t = await getTranslations("WhereToWatch");
  return (
    <section aria-labelledby="where-title" className="flex flex-col gap-4 rounded-card border border-border bg-surface p-5 sm:p-6">
      <h2 id="where-title" className="font-display text-h2 font-semibold">
        {t("title", { country: countryName })}
      </h2>
      {groups.length === 0 ? (
        <p className="text-ink-muted">
          {t("none", { country: countryName })}
          {notStreamingNote ? ` ${notStreamingNote}` : ""}
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          {groups.map((group) => (
            <div key={group.kind} className="flex flex-col gap-2">
              <h3 className="text-small font-semibold uppercase tracking-wide text-ink-muted">{t(`group.${group.kind}`)}</h3>
              <ul className="flex flex-wrap gap-2">
                {group.providers.map((provider) => {
                  const logo = tmdbImage(provider.logoPath, "w92");
                  return (
                    <li
                      key={provider.id}
                      className={`flex min-h-11 items-center gap-2 rounded-full py-1 pr-4 pl-1 text-small font-semibold ${
                        provider.mine ? "bg-pistachio text-on-accent" : "border border-border bg-raised text-ink"
                      }`}
                    >
                      {logo ? <Image src={logo} alt="" width={32} height={32} unoptimized className="size-8 rounded-full" /> : (
                        <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-full bg-plum text-small text-white">
                          {provider.name.charAt(0)}
                        </span>
                      )}
                      {provider.mine ? t("mine", { name: provider.name }) : provider.name}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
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
        <p>
          {t("attribution")} {t("freshness")}
        </p>
      </div>
    </section>
  );
}
