"use client";

import type { MovieAction, MovieActionResult } from "@/app/api/account/movie/[id]/route";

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
