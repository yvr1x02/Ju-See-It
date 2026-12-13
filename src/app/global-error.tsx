"use client";

// The last resort, when even the layout fails: no translations or styles are loaded, so a plain page
// in Italian and English with a way to try again.
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="it">
      <body style={{ margin: 0, minHeight: "100dvh", background: "#140a12", color: "#f3ecef", fontFamily: "system-ui, sans-serif" }}>
        <main style={{ maxWidth: "36rem", padding: "2rem 1.25rem", display: "flex", flexDirection: "column", gap: "1rem" }}>
          <h1 style={{ margin: 0 }}>Qualcosa è andato storto</h1>
          <p lang="en" style={{ margin: 0, color: "#c3afbc" }}>
            Something went wrong.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{ alignSelf: "flex-start", minHeight: "2.75rem", padding: "0 1.25rem", borderRadius: "0.75rem", border: 0, background: "#9b0047", color: "#fff", fontWeight: 600 }}
          >
            Riprova · Try again
          </button>
        </main>
      </body>
    </html>
  );
}
