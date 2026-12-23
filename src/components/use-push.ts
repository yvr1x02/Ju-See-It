"use client";

import { useLocale } from "next-intl";
import { useEffect, useState } from "react";
import type { PushKeyResult } from "@/app/api/push/route";

// Notifications on this device (ADR-0009): whether they are on, and turning them on and off.

export type PushStatus = "loading" | "unsupported" | "off" | "on" | "denied";

async function readStatus(): Promise<PushStatus> {
  // On the iPhone these exist only in the app on the home screen, not in Safari.
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  const registration = await navigator.serviceWorker.getRegistration();
  const subscription = Notification.permission === "granted" ? await registration?.pushManager.getSubscription() : null;
  return subscription ? "on" : "off";
}

async function send(method: "POST" | "DELETE", body: object): Promise<void> {
  const response = await fetch("/api/push", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!response.ok) throw new Error(`push ${response.status}`);
}

async function subscribe(locale: string): Promise<PushStatus> {
  // First of all, still inside the tap: Safari refuses the question otherwise.
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission === "denied" ? "denied" : "off";
  await navigator.serviceWorker.register("/sw.js");
  const registration = await navigator.serviceWorker.ready;
  const response = await fetch("/api/push", { cache: "no-store" });
  if (!response.ok) throw new Error(`push ${response.status}`);
  const { publicKey } = (await response.json()) as PushKeyResult;
  const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey });
  try {
    await send("POST", { subscription: subscription.toJSON(), locale });
  } catch (error) {
    // Not saved on the server: on here would be a lie.
    await subscription.unsubscribe();
    throw error;
  }
  return "on";
}

async function unsubscribe(): Promise<PushStatus> {
  const registration = await navigator.serviceWorker.getRegistration();
  const subscription = await registration?.pushManager.getSubscription();
  if (subscription) {
    await send("DELETE", { endpoint: subscription.endpoint });
    await subscription.unsubscribe();
  }
  return "off";
}

export function usePush() {
  const locale = useLocale();
  const [status, setStatus] = useState<PushStatus>("loading");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    readStatus()
      .catch((): PushStatus => "unsupported")
      .then((next) => {
        if (current) setStatus(next);
      });
    return () => {
      current = false;
    };
  }, []);

  async function run(action: () => Promise<PushStatus>) {
    setBusy(true);
    setFailed(false);
    try {
      setStatus(await action());
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return { status, busy, failed, turnOn: () => run(() => subscribe(locale)), turnOff: () => run(unsubscribe) };
}
