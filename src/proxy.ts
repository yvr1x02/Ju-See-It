import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

// Sends addresses without a language to the saved one (cookie), else the browser's, else Italian (ADR-0004).
export default createMiddleware(routing);

export const config = {
  // Everything but Next.js internals, API routes and files with an extension.
  matcher: "/((?!api|_next|_vercel|.*\\..*).*)",
};
