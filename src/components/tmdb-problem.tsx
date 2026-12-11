import { getTranslations } from "next-intl/server";
import { TmdbNotConfiguredError, TmdbRateLimitError } from "@/lib/tmdb/client";

// What a page says when TMDB can't answer (ADR-0003): how long to wait on a 429, never a stack trace.
export async function TmdbProblem({ error }: { error: unknown }) {
  const t = await getTranslations("Problems");
  let message = t("unavailable");
  if (error instanceof TmdbNotConfiguredError) message = t("notConfigured");
  if (error instanceof TmdbRateLimitError) {
    message = error.retryAfter ? t("rateLimitSeconds", { seconds: error.retryAfter }) : t("rateLimit");
  }
  return (
    <p role="status" className="rounded-card border border-border bg-surface p-5 text-ink-muted">
      {message}
    </p>
  );
}
