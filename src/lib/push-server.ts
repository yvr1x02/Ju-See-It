import "server-only";
import { generateVAPIDKeys, sendNotification } from "web-push";
import { database } from "./db/client";
import { getPushKeys, type PushKeys, type PushTarget } from "./db/push";
import type { PushMessage } from "./push";

// Sending notifications (ADR-0009). The key pair lives in the database, so there is nothing to set up on Vercel.

/** Apple wants a contact in every message, a URL or a mailto: the app's public address. */
const subject = "https://juseeit.vercel.app";

export async function pushKeys(): Promise<PushKeys> {
  return getPushKeys(await database(), generateVAPIDKeys);
}

/** Rejects with web-push's error (`statusCode`, `body`) when the push service refuses. */
export async function sendPush(target: PushTarget, message: PushMessage, ttl: number, keys: PushKeys): Promise<void> {
  await sendNotification({ endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } }, JSON.stringify(message), {
    vapidDetails: { subject, ...keys },
    TTL: ttl,
    urgency: "high",
    timeout: 10_000,
  });
}
