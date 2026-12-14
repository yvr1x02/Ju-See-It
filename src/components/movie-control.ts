// The movie page's controls (Da vedere, Preferito, voto, the user's lists) share one look, so they read
// as one group: a pill with a border, filled pistachio (the colour of "yours", DESIGN) when it is on.
export const movieControl =
  "flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-full border border-border-strong px-4 text-small font-semibold text-ink transition-transform hover:bg-raised disabled:opacity-60 motion-safe:active:scale-95";
export const movieControlOn = "border-pistachio bg-pistachio text-on-accent hover:bg-pistachio";
