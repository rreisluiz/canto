import type { MetadataRoute } from "next";
import { brandColors } from "@/lib/brand-colors";
import { t } from "@/i18n/pt-BR";

// The approved logo files. Chrome only updates the icon of an installed app when
// its address changes, so a new drawing always needs a new file name.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: t.app.name,
    short_name: t.app.name,
    description: t.app.description,
    lang: "pt-BR",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: brandColors.page,
    theme_color: brandColors.night,
    icons: [
      { src: "/icons/epopeia-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/epopeia-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "/icons/epopeia-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
