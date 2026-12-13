import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

// A film, a person or a page that doesn't exist: the way back is the search or the Home.
export default function NotFound() {
  const t = useTranslations("NotFound");
  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <h1 className="font-display text-h1 font-bold">{t("title")}</h1>
      <p className="text-ink-muted">{t("body")}</p>
      <div className="grid gap-3 sm:flex">
        <Link href="/search" className="btn btn-primary">
          {t("search")}
        </Link>
        <Link href="/" className="btn btn-outline">
          {t("home")}
        </Link>
      </div>
    </div>
  );
}
