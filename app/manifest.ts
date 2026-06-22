import type { MetadataRoute } from "next";

// Web App Manifest: habilita "Agregar a pantalla de inicio" (PWA instalable).
// Next lo sirve en /manifest.webmanifest y agrega el <link rel="manifest"> solo.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Play Futbol CUP",
    short_name: "Play Futbol",
    description:
      "Seguí el torneo Play Futbol CUP: fixture, posiciones por zona y eliminatorias.",
    start_url: "/",
    display: "standalone",
    background_color: "#000000",
    theme_color: "#000000",
    orientation: "portrait",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
