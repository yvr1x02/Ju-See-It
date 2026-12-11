// The TMDB login (ADR-0002): which cookie holds it and how. Pure, so it can be tested without Next.js.

/** `__Host-`: only over HTTPS (localhost counts), only for this host, path "/". */
export const sessionCookie = "__Host-session";

/** TMDB sessions don't expire by themselves: the cookie lasts 90 days, then the user logs in again. */
export const sessionMaxAge = 90 * 24 * 60 * 60;

export const sessionCookieOptions = {
  path: "/",
  httpOnly: true,
  secure: true,
  sameSite: "lax",
  maxAge: sessionMaxAge,
} as const;

export type Session = { accountId: number; sessionId: string };

/** "accountId.sessionId": the account id is needed by every list call, so it travels with the session. */
export function encodeSession(session: Session): string {
  return `${session.accountId}.${session.sessionId}`;
}

export function parseSession(value: string | undefined): Session | null {
  const match = value?.match(/^(\d{1,12})\.([A-Za-z0-9]{16,128})$/);
  if (!match) return null;
  return { accountId: Number(match[1]), sessionId: match[2] };
}

/**
 * Where to go after logging in: only a path of this app in the given language, never another site.
 * Anything else falls back to the list.
 */
export function safeReturnPath(value: string | null | undefined, locale: string): string {
  const fallback = `/${locale}/list`;
  if (!value || (!value.startsWith(`/${locale}/`) && value !== `/${locale}`)) return fallback;
  if (value.startsWith("//") || value.includes("\\") || /[\u0000-\u001f]/.test(value)) return fallback;
  return value;
}

/**
 * Changes to the user's data come only from this site's own pages (ADR-0002): the browser's Origin
 * must be ours. Requests without Origin are refused too.
 */
export function isSameOrigin(origin: string | null, requestUrl: string): boolean {
  if (!origin) return false;
  try {
    return new URL(origin).origin === new URL(requestUrl).origin;
  } catch {
    return false;
  }
}
