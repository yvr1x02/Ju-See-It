import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

export default function NotFound() {
  const t = useTranslations("NotFound");
  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <h1 className="font-display text-h1 font-bold">{t("title")}</h1>
      <p className="text-ink-muted">{t("body")}</p>
      <p>
        <Link href="/">{t("home")}</Link>
      </p>
    </div>
  );
}
