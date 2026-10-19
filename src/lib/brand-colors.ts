// Hex copies of design tokens for places that cannot read CSS variables
// (the web manifest, <meta name="theme-color">, emails). Keep in sync with
// src/app/globals.css (light theme).
export const brandColors = {
  chrome: "#1E2A3F",
  parchment: "#F6F1E7",
} as const;

/** The light tokens an email uses inline (mail apps don't read CSS variables). */
export const emailColors = {
  parchment: "#F6F1E7",
  paper: "#FFFFFF",
  hairline: "#E4DCCB",
  ink: "#1E2A3F",
  stone: "#6B6A66",
  onPrimary: "#F6F1E7",
} as const;
