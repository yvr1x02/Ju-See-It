import { useId } from "react";

// The torn film strip of the empty pages (user's choice, 2026-12-14): decoration only, drawn here in the
// app's colours, no image file. A warm glow where it tore, no blood.
export function EmptyArt({ className = "" }: { className?: string }) {
  const glow = useId();
  return (
    <svg aria-hidden="true" viewBox="0 0 240 150" className={`h-auto w-56 sm:w-64 ${className}`}>
      <defs>
      <radialGradient id={glow}><stop offset="0" stopColor="#b5502a" stopOpacity=".45"/><stop offset=".6" stopColor="#9b0047" stopOpacity=".15"/><stop offset="1" stopColor="#9b0047" stopOpacity="0"/></radialGradient>
      </defs>
      <ellipse cx="120" cy="128" rx="96" ry="6" fill="#000" opacity=".45"/>
      <ellipse cx="120" cy="72" rx="60" ry="50" fill={`url(#${glow})`}/>
      <g transform="rotate(-10 120 75)">
      <path d="M8 50 H110 L102 57 L112 64 L101 71 L111 78 L103 86 L109 94 H8 Z" fill="#2e1828" stroke="#6b2a55" strokeWidth="2" strokeLinejoin="round"/>
      <g transform="rotate(14 130 72)">
      <path d="M232 50 H130 L138 57 L128 64 L139 71 L129 78 L137 86 L131 94 H232 Z" fill="#2e1828" stroke="#6b2a55" strokeWidth="2" strokeLinejoin="round"/>
      <g fill="#140a12">
      <rect x="142" y="54" width="8" height="6" rx="1"/><rect x="160" y="54" width="8" height="6" rx="1"/><rect x="178" y="54" width="8" height="6" rx="1"/><rect x="196" y="54" width="8" height="6" rx="1"/><rect x="214" y="54" width="8" height="6" rx="1"/>
      <rect x="142" y="84" width="8" height="6" rx="1"/><rect x="160" y="84" width="8" height="6" rx="1"/><rect x="178" y="84" width="8" height="6" rx="1"/><rect x="196" y="84" width="8" height="6" rx="1"/><rect x="214" y="84" width="8" height="6" rx="1"/>
      </g>
      <rect x="148" y="63" width="30" height="18" rx="2" fill="#20111c"/><rect x="184" y="63" width="30" height="18" rx="2" fill="#20111c"/>
      </g>
      <g fill="#140a12">
      <rect x="16" y="54" width="8" height="6" rx="1"/><rect x="34" y="54" width="8" height="6" rx="1"/><rect x="52" y="54" width="8" height="6" rx="1"/><rect x="70" y="54" width="8" height="6" rx="1"/><rect x="88" y="54" width="8" height="6" rx="1"/>
      <rect x="16" y="84" width="8" height="6" rx="1"/><rect x="34" y="84" width="8" height="6" rx="1"/><rect x="52" y="84" width="8" height="6" rx="1"/><rect x="70" y="84" width="8" height="6" rx="1"/><rect x="88" y="84" width="8" height="6" rx="1"/>
      </g>
      <rect x="26" y="63" width="30" height="18" rx="2" fill="#20111c"/><rect x="62" y="63" width="30" height="18" rx="2" fill="#20111c"/>
      </g>
      <g fill="#e8973a" opacity=".8"><circle cx="122" cy="54" r="1.6"/><circle cx="128" cy="46" r="1.1"/><circle cx="116" cy="44" r="1"/><circle cx="125" cy="98" r="1.3"/></g>
    </svg>
  );
}

/** An empty page or section: the drawing, a title, a line and what to do next. */
export function EmptyState({ title, body, children }: { title: string; body?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-2 py-6 text-center">
      <EmptyArt />
      <p className="font-display text-xl font-semibold">{title}</p>
      {body ? <p className="max-w-md text-ink-muted">{body}</p> : null}
      {children ? <div className="mt-1 flex flex-wrap justify-center gap-3">{children}</div> : null}
    </div>
  );
}
