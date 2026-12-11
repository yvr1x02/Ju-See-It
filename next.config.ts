import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { assertRealTmdbOnVercel } from "./src/lib/tmdb/endpoints";

// Read by `next build` and `next start`: on Vercel a fake TMDB address stops both.
assertRealTmdbOnVercel();

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  // No cacheComponents: ADR-0003 uses the fetch cache with revalidate, which survives deploys.
  images: {
    remotePatterns: [{ protocol: "https", hostname: "image.tmdb.org", pathname: "/t/p/**" }],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withNextIntl(nextConfig);
