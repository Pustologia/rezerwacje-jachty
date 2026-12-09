import type { MetadataRoute } from "next";

// Panel armatora instalowany na telefonie jako aplikacja (PWA): ikona na ekranie głównym.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Panel rezerwacji – Czartery Szatanek",
    short_name: "Rezerwacje",
    description: "Kalendarz floty, rezerwacje i klienci",
    start_url: "/admin",
    scope: "/",
    display: "standalone",
    background_color: "#10253D",
    theme_color: "#10253D",
    lang: "pl",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
