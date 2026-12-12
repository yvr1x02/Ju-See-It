import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { PersonSummary } from "@/lib/tmdb/types";
import { Poster } from "./poster";

export function PersonCard({ person, role }: { person: PersonSummary; role?: string }) {
  const t = useTranslations("Person");
  const department = role ?? (person.department ? t("department", { department: person.department }) : null);
  return (
    <li>
      <Link href={`/person/${person.id}`} className="group flex h-full flex-col gap-2 rounded-xl text-ink no-underline">
        <Poster path={person.profilePath} size="w185" alt="" kind="profile" />
        <span className="font-semibold leading-snug group-hover:underline">{person.name}</span>
        {department ? <span className="text-small text-ink-muted">{department}</span> : null}
      </Link>
    </li>
  );
}
