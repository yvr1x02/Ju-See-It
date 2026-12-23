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

/** The year the Christmas lily was last seen on this device: it comes back every year. */
export const christmasCookie = "christmas";

/** The lily in the snow comes on 24 and 25 December, in the browser's time zone. */
export function isChristmas(now: Date): boolean {
  return now.getMonth() === 11 && (now.getDate() === 24 || now.getDate() === 25);
}

/** Which lily to show now, if any. At Christmas the one in the snow comes first, even on a first visit. */
export function lilyToShow(cookieHeader: string, now: Date): "welcome" | "christmas" | null {
  if (isChristmas(now)) {
    const seen = cookieHeader.split(";").some((part) => part.trim() === `${christmasCookie}=${now.getFullYear()}`);
    if (!seen) return "christmas";
  }
  return hasBeenWelcomed(cookieHeader) ? null : "welcome";
}

/** The cookie that marks this year's Christmas lily as seen. */
export function christmasSeenCookie(now: Date, secure: boolean): string {
  return `${christmasCookie}=${now.getFullYear()}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax${secure ? "; secure" : ""}`;
}
