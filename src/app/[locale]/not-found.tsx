import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { EmptyArt } from "@/components/empty-state";

// A film, a person or a page that doesn't exist: the way back is the search or the Home.
export default function NotFound() {
  const t = useTranslations("NotFound");
  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center gap-4 py-6 text-center">
      <EmptyArt />
      <h1 className="font-display text-h1 font-bold">{t("title")}</h1>
      <p className="text-ink-muted">{t("body")}</p>
      <div className="grid w-full gap-3 sm:flex sm:w-auto sm:justify-center">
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
