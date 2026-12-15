import { getTranslations } from "next-intl/server";
import { DatabaseNotConfiguredError } from "@/lib/db/client";
import { TmdbUnauthorizedError } from "@/lib/tmdb/client";
import { TmdbProblem } from "./tmdb-problem";

/** What a shared list page says when the database or TMDB can't answer. */
export async function SharedProblem({ error }: { error: unknown }) {
  const t = await getTranslations("Shared");
  if (error instanceof TmdbUnauthorizedError || error instanceof DatabaseNotConfiguredError) {
    return (
      <p role="alert" className="rounded-card border border-rust bg-surface p-4">
        {error instanceof TmdbUnauthorizedError ? t("errorLogin") : t("notConfigured")}
      </p>
    );
  }
  if (error instanceof Error && error.name.startsWith("Tmdb")) return <TmdbProblem error={error} />;
  console.error("Shared lists:", error instanceof Error ? error.message : error);
  return (
    <p role="status" className="rounded-card border border-border bg-surface p-5 text-ink-muted">
      {t("unavailable")}
    </p>
  );
}
