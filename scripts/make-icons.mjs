// Writes the app icons (PWA manifest, apple-touch-icon, favicon) as static
// files. Run once, commit the PNGs, run again only when the design changes:
//
//   node scripts/make-icons.mjs
//
// Needs internet: it downloads the letter "C" of Fraunces from Google Fonts
// (ImageResponse needs ttf/otf/woff; next/font only has woff2).
// Why a script and not src/app/icon.tsx: docs/DECISIONS.md (Step 1.5.3).
import { mkdir, writeFile } from "node:fs/promises";
import { createElement as h } from "react";
// ".js": Node's ESM loader needs the extension (next has no "exports" map).
import { ImageResponse } from "next/og.js";

// Hex copies of the `chrome` and `brass` tokens (src/app/globals.css).
const NAVY = "#1E2A3F";
const BRASS = "#B8873A";

const ICONS = [
  // `scale` = the letter's font size as a share of the icon size.
  { file: "public/icons/icon-192.png", size: 192, scale: 0.78 },
  { file: "public/icons/icon-512.png", size: 512, scale: 0.78 },
  // Maskable: Android may crop to a circle of 80% of the size.
  { file: "public/icons/icon-maskable-512.png", size: 512, scale: 0.66 },
  { file: "src/app/apple-icon.png", size: 180, scale: 0.72 },
  { file: "src/app/favicon.ico", size: 32, scale: 1.1, ico: true },
];

async function loadFraunces() {
  const cssUrl =
    "https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@144,600&text=C";
  const css = await (await fetch(cssUrl)).text();
  const fontUrl = css.match(/src: url\((.+?)\) format\('(?:truetype|opentype)'\)/)?.[1];
  if (!fontUrl) throw new Error(`No TrueType font in Google Fonts CSS:\n${css}`);
  return (await fetch(fontUrl)).arrayBuffer();
}

async function render(font, size, scale) {
  const letter = h(
    "div",
    {
      style: {
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: NAVY,
        color: BRASS,
        fontFamily: "Fraunces",
        fontSize: size * scale,
        lineHeight: 1,
      },
    },
    "C",
  );
  const response = new ImageResponse(letter, {
    width: size,
    height: size,
    fonts: [{ name: "Fraunces", data: font, weight: 600, style: "normal" }],
  });
  return Buffer.from(await response.arrayBuffer());
}

// An .ico file may hold a PNG as is: 6-byte header + one 16-byte entry.
function pngToIco(png, size) {
  const header = Buffer.alloc(22);
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(1, 4); // one image
  header.writeUInt8(size, 6);
  header.writeUInt8(size, 7);
  header.writeUInt16LE(1, 10); // color planes
  header.writeUInt16LE(32, 12); // bits per pixel
  header.writeUInt32LE(png.length, 14);
  header.writeUInt32LE(22, 18); // image data starts after the header
  return Buffer.concat([header, png]);
}

const font = await loadFraunces();
await mkdir("public/icons", { recursive: true });
for (const { file, size, scale, ico } of ICONS) {
  const png = await render(font, size, scale);
  await writeFile(file, ico ? pngToIco(png, size) : png);
  console.log(`${file} (${size}×${size})`);
}
