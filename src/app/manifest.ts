import type { MetadataRoute } from "next";

// Lets the phone install the site as an app (home screen icon, full screen, no browser bar).
// start_url "/" goes through the proxy, which opens the saved language.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Ju saw it?",
    short_name: "Ju saw it?",
    description: "I tuoi film e dove vederli in Italia.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#140a12",
    theme_color: "#140a12",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
