import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

function Chevron({ direction }: { direction: "left" | "right" }) {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={direction === "left" ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"} />
    </svg>
  );
}

/**
 * The page number on top, then two buttons of the same size: the missing one stays as a dimmed
 * placeholder, so "Successiva" never jumps to the left on the first page. Nothing with one page.
 */
export async function Pager({ page, total, href }: { page: number; total: number; href: (page: number) => string }) {
  if (total <= 1) return null;
  const t = await getTranslations("List");
  return (
    <nav aria-label={t("pagesLabel")} className="flex flex-col items-center gap-3 border-t border-border pt-6">
      <p className="text-small font-semibold text-ink-muted">{t("pageOf", { page, total })}</p>
      <div className="grid w-full max-w-md grid-cols-2 gap-2">
        {page > 1 ? (
          <Link href={href(page - 1)} aria-label={t("previous")} className="btn btn-outline">
            <Chevron direction="left" />
            {t("previousShort")}
          </Link>
        ) : (
          <span aria-hidden="true" className="btn btn-outline cursor-default opacity-40 hover:bg-transparent">
            <Chevron direction="left" />
            {t("previousShort")}
          </span>
        )}
        {page < total ? (
          <Link href={href(page + 1)} aria-label={t("next")} className="btn btn-outline">
            {t("nextShort")}
            <Chevron direction="right" />
          </Link>
        ) : (
          <span aria-hidden="true" className="btn btn-outline cursor-default opacity-40 hover:bg-transparent">
            {t("nextShort")}
            <Chevron direction="right" />
          </span>
        )}
      </div>
    </nav>
  );
}
