"use client";

import { useTranslations } from "next-intl";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { MovieRow } from "./movie-row";
import { useRecent } from "./recent-items";

/** "Aperti di recente" on the search page: what was opened from the quick search since the app started. */
export function RecentMovies() {
  const t = useTranslations("Search");
  const recent = useRecent();
  if (!recent.length) return null;
  return (
    <section aria-labelledby="recent-title" className="flex flex-col gap-4">
      <h2 id="recent-title" className="font-display text-h2 font-semibold">
        {t("recent")}
      </h2>
      <MovieRow compact label={t("recent")}>
        {recent.map((item) => (
          <li key={`${item.type}-${item.id}`}>
            <Link href={`/${item.type}/${item.id}`} className="flex flex-col gap-2 text-ink no-underline">
              {item.image ? (
                <Image src={item.image} alt="" width={176} height={264} unoptimized className="aspect-[2/3] w-full rounded-xl object-cover" />
              ) : (
                <span aria-hidden="true" className="aspect-[2/3] w-full rounded-xl bg-gradient-to-br from-olive via-crimson to-rust" />
              )}
              <span className="line-clamp-2 text-small leading-snug font-semibold">{item.title}</span>
            </Link>
          </li>
        ))}
      </MovieRow>
    </section>
  );
}
