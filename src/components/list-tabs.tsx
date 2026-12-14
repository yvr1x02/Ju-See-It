import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { listTabs, type ListTab } from "@/lib/list";

/** The chips at the top of "La mia lista": the three TMDB lists, then the user's own lists. */
export async function ListTabs({ current }: { current: ListTab | "lists" }) {
  const t = await getTranslations("List");
  const lists = await getTranslations("Lists");
  return (
    <nav aria-label={t("tabsLabel")} className="flex flex-wrap gap-2">
      {listTabs.map((tab) => (
        <Link key={tab} href={`/list?tab=${tab}`} aria-current={tab === current ? "page" : undefined} className="chip">
          {t(`tab.${tab}`)}
        </Link>
      ))}
      <Link href="/lists" aria-current={current === "lists" ? "page" : undefined} className="chip">
        {lists("tab")}
      </Link>
    </nav>
  );
}
