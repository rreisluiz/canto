// Hex copies of design tokens for places that cannot read CSS variables
// (the web manifest, <meta name="theme-color">, emails). Keep in sync with
// src/app/globals.css (light theme).
export const brandColors = {
  night: "#062E31",
  page: "#FDFBF6",
} as const;

/** The light tokens an email uses inline (mail apps don't read CSS variables). */
export const emailColors = {
  page: "#FDFBF6",
  surface: "#FFFFFF",
  line: "#DDD9CC",
  ink: "#12282A",
  soft: "#55605D",
  primary: "#0B5351",
  onPrimary: "#FFFFFF",
  night: "#062E31",
  onNight: "#F3EEDF",
  gold: "#E2B75F",
} as const;
