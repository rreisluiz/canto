import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // Dev only: lets a phone on the home network open the dev server at
  // http://<PC's IP>:3000. Next blocks its dev files for other origins, so
  // without this the page shows but never becomes interactive (no ☰, no
  // buttons). Ignored by `next build` / production.
  allowedDevOrigins: ["192.168.*.*"],
  partialPrefetching: true,
  // Only Canto itself may show Canto in a frame ("Consultar ao lado").
  async headers() {
    return [{ source: "/:path*", headers: [{ key: "X-Frame-Options", value: "SAMEORIGIN" }] }];
  },
  // The menu went from "by ministry" to "by function" (docs/PRODUCT.md), so
  // links people saved, and the ones in old emails, keep working.
  async redirects() {
    const to = (source: string, destination: string, aba?: string) => ({
      source,
      destination,
      permanent: false,
      ...(aba ? { has: [{ type: "query" as const, key: "aba", value: aba }] } : {}),
    });
    return [
      to("/gestao/louvor", "/gestao/repertorio", "musicas"),
      to("/gestao/louvor", "/gestao/repertorio", "repertorio"),
      to("/gestao/louvor", "/gestao/pessoas/ministerios", "equipe"),
      to("/gestao/louvor", "/gestao/escalas"),
      to("/gestao/midia", "/gestao/comunicacao?ver=avisos", "avisos"),
      to("/gestao/midia", "/gestao/pessoas/ministerios", "equipe"),
      to("/gestao/midia", "/gestao/escalas"),
      to("/gestao/midia/avisos/:path*", "/gestao/comunicacao/avisos/:path*"),
      to("/gestao/pessoas", "/gestao/pessoas/ministerios", "ministerios"),
      to("/gestao/programacao", "/gestao/celebracoes"),
    ];
  },
  experimental: {
    // Keep pages already visited in the browser's memory for 5 minutes, so
    // going back to a tab is instant (the default is 0: every tap asks the
    // server again). A save clears it at once (Server Actions call
    // refresh()); changes made by other people show up within 5 minutes, or
    // on a reload. Lost when the app is closed. DECISIONS 2026-10-18.
    staleTimes: { dynamic: 300 },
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

export default nextConfig;
