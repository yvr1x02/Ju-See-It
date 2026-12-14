// A row of film cards that scrolls sideways (Home). The cards are links, so the keyboard reaches every one;
// the row never makes the page itself scroll sideways.
export function MovieRow({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <ul
      aria-label={label}
      className="-mx-5 flex snap-x scroll-px-5 gap-4 overflow-x-auto px-5 pb-3 sm:-mx-8 sm:scroll-px-8 sm:px-8 [&>li]:w-[8.5rem] [&>li]:shrink-0 [&>li]:snap-start sm:[&>li]:w-44"
    >
      {children}
    </ul>
  );
}
