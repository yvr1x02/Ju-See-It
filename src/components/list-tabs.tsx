import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { listTabs, type ListTab } from "@/lib/list";
import { SharedNewsMark } from "./shared-news";

/** The chips at the top of "La mia lista": the three TMDB lists, the user's own lists, the shared ones. */
export async function ListTabs({ current, counts }: { current: ListTab | "lists" | "shared"; counts?: Partial<Record<ListTab, number>> }) {
  const t = await getTranslations("List");
  const lists = await getTranslations("Lists");
  const shared = await getTranslations("Shared");
  return (
    // On the phone one row that scrolls sideways, instead of a second line of chips.
    <nav aria-label={t("tabsLabel")} className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
      {listTabs.map((tab) => (
        <Link key={tab} href={`/list?tab=${tab}`} aria-current={tab === current ? "page" : undefined} className="chip shrink-0">
          {t(`tab.${tab}`)}
          {counts?.[tab] !== undefined ? <span className={`font-normal ${tab === current ? "" : "text-ink-muted"}`}>{counts[tab]}</span> : null}
        </Link>
      ))}
      <Link href="/lists" aria-current={current === "lists" ? "page" : undefined} className="chip shrink-0">
        {lists("tab")}
      </Link>
      <Link href="/lists/shared" aria-current={current === "shared" ? "page" : undefined} className="chip shrink-0">
        {shared("tab")}
        <SharedNewsMark />
      </Link>
    </nav>
  );
}
