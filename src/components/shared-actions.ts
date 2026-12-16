"use client";

import type { SharedListsResult, CreateSharedListResult } from "@/app/api/shared/route";
import type { RenewInviteResult } from "@/app/api/shared/[id]/invite/route";
import type { JoinSharedListResult } from "@/app/api/shared/join/route";
import { sharedListNews } from "@/lib/shared-lists";

// The shared lists from the browser, through the app's own Route Handlers (ADR-0005).

export type SharedProblem = "login" | "rateLimit" | "limit" | "notFound" | "notConfigured" | "unavailable";

export class SharedActionError extends Error {
  constructor(readonly reason: SharedProblem, readonly kind: string | null = null) {
    super(reason);
  }
}

async function sharedFetch(url: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(url, { ...init, headers: { "Content-Type": "application/json", ...init?.headers } });
  if (response.ok) return response;
  const body = (await response.json().catch(() => ({}))) as { error?: string; kind?: string };
  const known: SharedProblem[] = ["login", "rateLimit", "limit", "notFound", "notConfigured"];
  const reason = known.find((value) => value === body.error) ?? "unavailable";
  throw new SharedActionError(reason, body.kind ?? null);
}

export async function fetchSharedLists(movieId: number): Promise<SharedListsResult["lists"]> {
  const response = await sharedFetch(`/api/shared?movie=${movieId}`, { cache: "no-store" });
  return ((await response.json()) as SharedListsResult).lists;
}

export async function createSharedList(name: string): Promise<string> {
  const response = await sharedFetch("/api/shared", { method: "POST", body: JSON.stringify({ name }) });
  return ((await response.json()) as CreateSharedListResult).id;
}

export async function setInSharedList(listId: string, movieId: number, present: boolean): Promise<void> {
  await sharedFetch(`/api/shared/${listId}`, { method: "POST", body: JSON.stringify({ movie: movieId, present }) });
}

export async function leaveSharedList(listId: string): Promise<void> {
  await sharedFetch(`/api/shared/${listId}`, { method: "DELETE" });
}

export async function renewInvite(listId: string): Promise<string> {
  const response = await sharedFetch(`/api/shared/${listId}/invite`, { method: "POST" });
  return ((await response.json()) as RenewInviteResult).code;
}

export async function joinSharedList(code: string): Promise<string> {
  const response = await sharedFetch("/api/shared/join", { method: "POST", body: JSON.stringify({ code }) });
  return ((await response.json()) as JoinSharedListResult).id;
}

/** The films the others added since each list was last opened, in all the user's lists. */
export async function fetchSharedNews(): Promise<number> {
  const response = await sharedFetch("/api/shared", { cache: "no-store" });
  return sharedListNews(((await response.json()) as SharedListsResult).lists);
}

export async function markSharedListSeen(listId: string): Promise<void> {
  await sharedFetch(`/api/shared/${listId}/seen`, { method: "POST" });
}
