import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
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
