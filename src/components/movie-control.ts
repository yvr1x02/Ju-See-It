// The movie page's controls (Da vedere, Preferito, voto, the user's lists) share one look, so they read
// as one group: a pill with a border, filled pistachio (the colour of "yours", DESIGN) when it is on.
export const movieControl =
  "flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-full border border-border-strong px-4 text-small font-semibold text-ink transition-transform hover:bg-raised disabled:opacity-60 motion-safe:active:scale-95";
// The film's own actions (Da vedere, Preferito, Visto, Liste) are tiles in one row: the icon over the word.
export const movieTile =
  "flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 rounded-control border border-border-strong px-1 text-center text-[0.8125rem] leading-tight font-semibold text-ink transition-transform hover:bg-raised disabled:opacity-60 max-[22rem]:text-xs motion-safe:active:scale-95";
export const movieControlOn = "border-pistachio bg-pistachio text-on-accent hover:bg-pistachio";
