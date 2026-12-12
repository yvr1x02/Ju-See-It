"use client";

import { createContext, useCallback, useContext, useState } from "react";

// One polite live region for the list page: a card that leaves the list can no longer announce itself.
const AnnounceContext = createContext<(message: string) => void>(() => {});

export function ListStatus({ children }: { children: React.ReactNode }) {
  const [message, setMessage] = useState("");
  const announce = useCallback((next: string) => setMessage(next), []);
  return (
    <AnnounceContext.Provider value={announce}>
      {children}
      <p role="status" className="sr-only" data-testid="list-announcer">
        {message}
      </p>
    </AnnounceContext.Provider>
  );
}

export function useAnnounce() {
  return useContext(AnnounceContext);
}
