import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { SwipeDeck } from "@/components/swipe-deck";
import { TmdbProblem } from "@/components/tmdb-problem";
import type { Locale } from "@/lib/locales";
import { getPreferences } from "@/lib/preferences-server";
import type { Session } from "@/lib/session";
import { getSession } from "@/lib/session-server";
import { parseRound, roundOf, type SwipeCard } from "@/lib/swipe";
import { getSwipeCards, getSwipeDeck } from "@/lib/tmdb/swipe";

export async function generateMetadata({ params }: PageProps<"/[locale]/swipe">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Swipe" });
  return { title: t("title") };
}

function loginHref(locale: string) {
  return `/api/auth/login?${new URLSearchParams({ locale, next: `/${locale}/swipe` })}`;
}

export default async function SwipePage({ params, searchParams }: PageProps<"/[locale]/swipe">) {
  const { locale: rawLocale } = await params;
  const locale = rawLocale as Locale;
  setRequestLocale(locale);
  const round = parseRound((await searchParams).round);
  const session = await getSession();
  const t = await getTranslations("Swipe");

  return (
    <div className="flex flex-col gap-3 sm:gap-6">
      <div className="flex max-w-3xl flex-col gap-2">
        <h1 className="font-display text-h1 font-bold">{t("title")}</h1>
        <p className="hidden text-ink-muted sm:block">{t("intro")}</p>
        {session ? null : (
          <p className="hidden rounded-card border border-pistachio bg-surface p-4 text-small sm:block">
            {t.rich("loginNotice", { link: (chunks) => <a href={loginHref(locale)}>{chunks}</a> })}
          </p>
        )}
      </div>
      {/* The cards need a few requests each: the title shows at once, the deck when TMDB has answered. */}
      <Suspense
        key={round}
        fallback={
          <div className="mx-auto flex w-full max-w-md flex-col gap-3">
            <p role="status" className="text-center text-small text-ink-muted">
              {t("loading")}
            </p>
            <div aria-hidden="true" className="flex flex-col gap-3 rounded-card border border-border bg-surface p-3">
              <div className="skeleton aspect-video rounded-xl" />
              <div className="skeleton h-11 rounded-full" />
              <div className="skeleton h-7 w-2/3 rounded" />
              <div className="skeleton h-4 w-1/2 rounded" />
            </div>
          </div>
        }
      >
        <Deck session={session} locale={locale} round={round} />
      </Suspense>
    </div>
  );
}

async function Deck({ session, locale, round }: { session: Session | null; locale: Locale; round: number }) {
  const { region, platforms } = await getPreferences();
  let cards: SwipeCard[];
  let hasMore: boolean;
  try {
    const deck = await getSwipeDeck(session, region, locale);
    const chosen = roundOf(deck, round);
    hasMore = chosen.hasMore;
    cards = await getSwipeCards(chosen.cards, region, locale);
  } catch (error) {
    return <TmdbProblem error={error} />;
  }
  return (
    <SwipeDeck cards={cards} mine={platforms} loggedIn={session !== null} loginHref={loginHref(locale)} nextHref={hasMore ? `/swipe?round=${round + 1}` : null} />
  );
}
