// A row of film cards that scrolls sideways (Home). The cards are links, so the keyboard reaches every one;
// the row never makes the page itself scroll sideways.
// `compact`: three and a bit per screen on the phone, instead of two and a bit.
export function MovieRow({ children, label, compact = false }: { children: React.ReactNode; label: string; compact?: boolean }) {
  return (
    <ul
      aria-label={label}
      className={`-mx-5 flex snap-x scroll-px-5 overflow-x-auto px-5 sm:-mx-8 sm:gap-4 sm:scroll-px-8 sm:px-8 sm:pb-3 [&>li]:shrink-0 [&>li]:snap-start sm:[&>li]:w-44 ${compact ? "gap-3 pb-1 [&>li]:w-[6.5rem]" : "gap-4 pb-3 [&>li]:w-[8.5rem]"}`}
    >
      {children}
    </ul>
  );
}
