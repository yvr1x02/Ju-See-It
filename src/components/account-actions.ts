"use client";

import type { CreateListResult, ListsResult } from "@/app/api/account/lists/route";
import type { MovieAction, MovieActionResult } from "@/app/api/account/movie/[id]/route";
import type { AccountStates } from "@/lib/tmdb/account";

export class AccountActionError extends Error {
  constructor(readonly reason: "login" | "rateLimit" | "unavailable", readonly retryAfter: number | null = null) {
    super(reason);
  }
}

/** A change to the user's list, through the app's own Route Handler (the session stays on the server). */
export async function sendMovieAction(movieId: number, action: MovieAction): Promise<MovieActionResult> {
  const response = await fetch(`/api/account/movie/${movieId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(action),
  });
  if (response.ok) return (await response.json()) as MovieActionResult;
  const body = (await response.json().catch(() => ({}))) as { retryAfter?: number | null };
  if (response.status === 401) throw new AccountActionError("login");
  if (response.status === 429) throw new AccountActionError("rateLimit", body.retryAfter ?? null);
  throw new AccountActionError("unavailable");
}

/** Where a film is in the user's list (Da vedere, Preferito, voto). */
export async function fetchMovieStates(movieId: number): Promise<AccountStates> {
  const response = await accountFetch(`/api/account/movie/${movieId}`, { cache: "no-store" });
  return (await response.json()) as AccountStates;
}

async function accountFetch(url: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(url, { ...init, headers: { "Content-Type": "application/json", ...init?.headers } });
  if (response.ok) return response;
  const body = (await response.json().catch(() => ({}))) as { retryAfter?: number | null };
  if (response.status === 401) throw new AccountActionError("login");
  if (response.status === 429) throw new AccountActionError("rateLimit", body.retryAfter ?? null);
  throw new AccountActionError("unavailable");
}

/** The user's own lists; with a film, whether it is in each one. */
export async function fetchUserLists(movieId?: number): Promise<ListsResult["lists"]> {
  const response = await accountFetch(`/api/account/lists${movieId ? `?movie=${movieId}` : ""}`, { cache: "no-store" });
  return ((await response.json()) as ListsResult).lists;
}

export async function createUserList(name: string, locale: string): Promise<CreateListResult["list"]> {
  const response = await accountFetch("/api/account/lists", { method: "POST", body: JSON.stringify({ name, locale }) });
  return ((await response.json()) as CreateListResult).list;
}

export async function setInUserList(listId: number, movieId: number, present: boolean): Promise<void> {
  await accountFetch(`/api/account/lists/${listId}`, { method: "POST", body: JSON.stringify({ movie: movieId, present }) });
}

export async function deleteUserList(listId: number): Promise<void> {
  await accountFetch(`/api/account/lists/${listId}`, { method: "DELETE" });
}
