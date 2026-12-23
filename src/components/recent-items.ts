"use client";

import { useSyncExternalStore } from "react";
import type { QuickSearchItem } from "@/app/api/search/route";

// The films and people opened from the quick search, only while the app is open: nothing is saved (ADR-0002).
// Shown by the quick search and by the search page.
let recent: QuickSearchItem[] = [];
const none: QuickSearchItem[] = [];
const listeners = new Set<() => void>();

export function addRecent(item: QuickSearchItem) {
  recent = [item, ...recent.filter((other) => other.type !== item.type || other.id !== item.id)].slice(0, 5);
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function useRecent(): QuickSearchItem[] {
  return useSyncExternalStore(subscribe, () => recent, () => none);
}
