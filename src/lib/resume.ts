// "Pick up where you were" (2026-12-16): reopening the app brings back the last page and the point
// you had scrolled to. Only the address and a scroll offset, in a plain cookie like the other app
// preferences (ADR-0002): no film or list data. The proxy reads it at the start of a session.
import { locales } from "./locales";

export const resumeCookie = "resume";
/** Thirty days: after that, the app opens on Home again. */
export const resumeMaxAge = 60 * 60 * 24 * 30;
const maxPathLength = 512;
const maxOffset = 1_000_000;

export type ResumePoint = { path: string; y: number };

/**
 * Whether `path` is an address of the app's pages, with its language: "/it", "/it/list?page=2".
 * Anything else (another site, "//host", an API route, a too long value) is refused, because the
 * cookie can be edited and the proxy redirects to it.
 */
export function isResumablePath(path: string): boolean {
  if (path.length === 0 || path.length > maxPathLength) return false;
  if (path.includes("//") || path.includes("\\") || path.includes("#") || /[\u0000-\u001f\u007f]/.test(path)) return false;
  const match = /^\/([a-z]{2})(?=$|[/?])/.exec(path);
  return !!match && (locales as readonly string[]).includes(match[1]);
}

/** The value written in the cookie: the offset, then the address. */
export function serializeResume(point: ResumePoint): string {
  return `${Math.max(0, Math.round(point.y))}:${encodeURIComponent(point.path)}`;
}

export function parseResume(value: string | undefined): ResumePoint | null {
  if (!value) return null;
  const separator = value.indexOf(":");
  if (separator < 1) return null;
  const y = Number(value.slice(0, separator));
  if (!Number.isInteger(y) || y < 0 || y > maxOffset) return null;
  let path: string;
  try {
    path = decodeURIComponent(value.slice(separator + 1));
  } catch {
    return null;
  }
  return isResumablePath(path) ? { path, y } : null;
}

/** The cookie's value in a `Cookie` header or in `document.cookie`. */
export function readResume(cookieHeader: string): ResumePoint | null {
  const part = cookieHeader
    .split(";")
    .map((piece) => piece.trim())
    .find((piece) => piece.startsWith(`${resumeCookie}=`));
  return parseResume(part?.slice(resumeCookie.length + 1));
}

/** The cookie as written from the browser, for the whole site; secure only over https. */
export function resumeCookieString(point: ResumePoint, secure: boolean): string {
  return `${resumeCookie}=${serializeResume(point)}; path=/; max-age=${resumeMaxAge}; samesite=lax${secure ? "; secure" : ""}`;
}

/**
 * Where the app should open instead of the address asked for, or null to open it as asked.
 * Only at the start of a session (no `splashed` cookie yet, splash.tsx), and only when the app is opened
 * on its start address ("/", or a language alone like "/it"): a link to a film opens that film.
 */
export function resumeTarget(requestPath: string, sessionStarted: boolean, point: ResumePoint | null): string | null {
  if (sessionStarted || !point) return null;
  const isStart = requestPath === "/" || (locales as readonly string[]).some((locale) => requestPath === `/${locale}` || requestPath === `/${locale}/`);
  if (!isStart) return null;
  return point.path === requestPath ? null : point.path;
}
