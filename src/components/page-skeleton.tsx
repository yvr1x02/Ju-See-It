import { useTranslations } from "next-intl";

// Shown at once while a page waits for TMDB (loading.tsx): the title and grey cards where the films will be.
export function PageSkeleton({ title, cards = 8 }: { title: string; cards?: number }) {
  const t = useTranslations("Layout");
  return (
    <div className="flex flex-col gap-8">
      <h1 className="font-display text-h1 font-bold">{title}</h1>
      <p role="status" className="sr-only">
        {t("loading")}
      </p>
      <ul aria-hidden="true" className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        {Array.from({ length: cards }, (_, index) => (
          <li key={index} className="flex flex-col gap-2">
            <div className="skeleton aspect-[2/3] rounded-xl" />
            <div className="skeleton h-4 w-3/4 rounded" />
            <div className="skeleton h-3 w-1/3 rounded" />
          </li>
        ))}
      </ul>
    </div>
  );
}
