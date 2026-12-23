// The lily shown once, at the very first opening of the app on a device (2026-12-16, for Julia).
// Remembered in a plain cookie like the other app preferences (ADR-0002): no film or list data.

export const welcomeCookie = "welcomed";
/** Ten years: it is meant to appear only once. */
export const welcomeMaxAge = 60 * 60 * 24 * 365 * 10;

/** Whether `document.cookie` says the lily was already shown on this device. */
export function hasBeenWelcomed(cookieHeader: string): boolean {
  return cookieHeader.split(";").some((part) => part.trim() === `${welcomeCookie}=1`);
}

/** The cookie that marks the welcome as seen, written from the browser. */
export function welcomedCookie(secure: boolean): string {
  return `${welcomeCookie}=1; path=/; max-age=${welcomeMaxAge}; samesite=lax${secure ? "; secure" : ""}`;
}

/** Says that the lily in the snow was already seen on this device (2026-12-23). */
export const christmasCookie = "christmas";

/** Which lily to show, if any: the one in the snow once per device, also to who has already seen the first one. */
export function lilyToShow(cookieHeader: string): "welcome" | "christmas" | null {
  if (!cookieHeader.split(";").some((part) => part.trim().startsWith(`${christmasCookie}=`))) return "christmas";
  return hasBeenWelcomed(cookieHeader) ? null : "welcome";
}

/** The cookie that marks the lily in the snow as seen. */
export function christmasSeenCookie(secure: boolean): string {
  return `${christmasCookie}=1; path=/; max-age=${welcomeMaxAge}; samesite=lax${secure ? "; secure" : ""}`;
}
