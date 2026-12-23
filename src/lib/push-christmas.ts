import type postgres from "postgres";
import { claimChristmas, deletePushSubscription, releaseChristmas, type PushTarget } from "./db/push";

/** The push service says this device is no longer there: app removed, or permission taken back. */
export function isGone(error: unknown): boolean {
  const status = (error as { statusCode?: unknown } | null)?.statusCode;
  return status === 404 || status === 410;
}

/** Sends the year's Christmas notification to who hasn't had it. Safe to run again: it picks up only what is left. */
export async function sendChristmas(
  sql: postgres.Sql,
  year: number,
  send: (target: PushTarget) => Promise<unknown>,
): Promise<{ sent: number; failed: number }> {
  const targets = await claimChristmas(sql, year);
  const results = await Promise.all(
    targets.map(async (target) => {
      try {
        await send(target);
        return true;
      } catch (error) {
        // In the server's log (Vercel → Logs): the reason, never the device's address.
        console.warn("Christmas notification not sent:", (error as { statusCode?: number }).statusCode, (error as { body?: string }).body ?? (error as Error).message);
        await (isGone(error) ? deletePushSubscription(sql, target.endpoint) : releaseChristmas(sql, target.endpoint));
        return false;
      }
    }),
  );
  const sent = results.filter(Boolean).length;
  return { sent, failed: results.length - sent };
}
