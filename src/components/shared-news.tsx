"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { fetchSharedNews, markSharedListSeen } from "./shared-actions";
import { useAccount } from "./use-account";

// The dot that says someone else added films to a shared list (request of 2026-12-16). Asked when the app
// opens and, at most every few minutes, when it comes back to the front: no polling (ADR-0003).

const newsKey = ["shared-news"];

/** How many films the others added since the lists were last opened; 0 without login or database. */
export function useSharedNews(): number {
  const { data: account } = useAccount();
  const { data } = useQuery({
    queryKey: newsKey,
    queryFn: fetchSharedNews,
    enabled: account?.loggedIn === true,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: true,
    retry: false,
  });
  return account?.loggedIn ? (data ?? 0) : 0;
}

/** The dot itself, on an icon or after a label. Its meaning is said by the link around it (`NewsLabel`). */
export function NewsDot({ className = "" }: { className?: string }) {
  return <span aria-hidden="true" className={`news-dot inline-block size-2.5 rounded-full bg-fuchsia ring-2 ring-bg ${className}`} />;
}

/** For screen readers, after the name of a link: "(2 film nuovi nelle liste condivise)". */
export function NewsLabel({ count }: { count: number }) {
  const t = useTranslations("Shared");
  return <span className="sr-only"> ({t("newsLabel", { count })})</span>;
}

/** The dot on the "Condivise" chip of La mia lista. */
export function SharedNewsMark() {
  const count = useSharedNews();
  return count ? (
    <>
      <NewsDot className="ml-1.5" />
      <NewsLabel count={count} />
    </>
  ) : null;
}

/** On the page of a shared list: tells the server it was opened, then the dot is asked again. */
export function SharedListSeen({ listId }: { listId: string }) {
  const client = useQueryClient();
  useEffect(() => {
    markSharedListSeen(listId)
      .then(() => client.invalidateQueries({ queryKey: newsKey }))
      .catch(() => {});
  }, [client, listId]);
  return null;
}
