import Image from "next/image";

// Shown only when the app starts: the logo on the dark background, then it fades out (globals.css, .splash).
// Moving between pages keeps the layout, so it doesn't come back there; the script, run before the first
// paint, hides it on every later full load (a reload, a login, another tab) through a session cookie,
// which lasts until the browser or the installed app is closed. Never takes a tap, hidden from screen
// readers: the page under it is already there.
const skipAfterStart =
  "try{var d=document;/(^|; )splashed=1/.test(d.cookie)?d.documentElement.dataset.splash='off':d.cookie='splashed=1; path=/; samesite=lax'}catch(e){}";

export function Splash() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: skipAfterStart }} />
      <div className="splash" aria-hidden="true">
        <Image src="/logo.png" alt="" width={417} height={120} priority className="splash-logo h-auto w-64 sm:w-80" />
      </div>
    </>
  );
}
