import Image from "next/image";

// Shown once per opening of the app: the logo on the dark background, then it fades out (globals.css,
// .splash). A full load only: moving between pages keeps the layout, so it doesn't come back. The script
// runs before the first paint and hides it on a reload in the same tab. Never takes a tap, hidden from
// screen readers: the page under it is already there.
const skipOnReload =
  "try{sessionStorage.getItem('splash')?document.documentElement.dataset.splash='off':sessionStorage.setItem('splash','1')}catch(e){}";

export function Splash() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: skipOnReload }} />
      <div className="splash" aria-hidden="true">
        <Image src="/logo.png" alt="" width={417} height={120} priority className="splash-logo h-auto w-64 sm:w-80" />
      </div>
    </>
  );
}
