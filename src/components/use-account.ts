"use client";

import { useQuery } from "@tanstack/react-query";
import type { AccountInfo } from "@/app/api/account/route";

/** Who is logged in, asked once per visit to /api/account: the session itself never reaches the page. */
export function useAccount() {
  return useQuery({
    queryKey: ["account"],
    queryFn: async (): Promise<AccountInfo> => {
      const response = await fetch("/api/account", { cache: "no-store" });
      if (!response.ok) throw new Error("account unavailable");
      return (await response.json()) as AccountInfo;
    },
    staleTime: 5 * 60 * 1000,
  });
}
