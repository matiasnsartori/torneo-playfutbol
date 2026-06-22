import type { MetadataRoute } from "next";

// Web App Manifest: habilita "Agregar a pantalla de inicio" (PWA instalable).
// Next lo sirve en /manifest.webmanifest y agrega el <link rel="manifest"> solo.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Mundial Hoy — Copa Mundial 2026",
    short_name: "Mundial Hoy",
    description:
      "Descubrí qué partidos de la Copa Mundial 2026 se juegan hoy, en tu horario y tu idioma.",
    start_url: "/",
    display: "standalone",
    background_color: "#091711",
    theme_color: "#091711",
    orientation: "portrait",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
