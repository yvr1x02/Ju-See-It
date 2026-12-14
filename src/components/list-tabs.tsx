import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { listTabs, type ListTab } from "@/lib/list";

/** The chips at the top of "La mia lista": the three TMDB lists, then the user's own lists. */
export async function ListTabs({ current }: { current: ListTab | "lists" }) {
  const t = await getTranslations("List");
  const lists = await getTranslations("Lists");
  return (
    // On the phone one row that scrolls sideways, instead of a second line of chips.
    <nav aria-label={t("tabsLabel")} className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
      {listTabs.map((tab) => (
        <Link key={tab} href={`/list?tab=${tab}`} aria-current={tab === current ? "page" : undefined} className="chip shrink-0">
          {t(`tab.${tab}`)}
        </Link>
      ))}
      <Link href="/lists" aria-current={current === "lists" ? "page" : undefined} className="chip shrink-0">
        {lists("tab")}
      </Link>
    </nav>
  );
}
