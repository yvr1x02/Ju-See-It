import { useTranslations } from "next-intl";
import { PageSkeleton } from "@/components/page-skeleton";

// Instant feedback while the page waits for TMDB (the page has no notFound(), so streaming early is safe).
export default function Loading() {
  const t = useTranslations("List");
  return <PageSkeleton title={t("title")} compact />;
}
