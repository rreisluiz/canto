import type { Metadata, Viewport } from "next";
import { Marcellus, Ysabeau_Office } from "next/font/google";
import { brandColors } from "@/lib/brand-colors";
import { THEME_SCRIPT } from "@/lib/domain/theme";
import { t } from "@/i18n/pt-BR";
import "./globals.css";

// Marcellus gives names (themes, texts, the brand) and has one weight only;
// Ysabeau Office guides (days, hours, people, buttons). docs/DESIGN.md.
const marcellus = Marcellus({
  variable: "--font-marcellus",
  weight: "400",
  subsets: ["latin"],
});

const ysabeau = Ysabeau_Office({
  variable: "--font-ysabeau",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: t.app.name,
  description: t.app.description,
};

// The browser bar color; the manifest's theme_color only covers the installed app.
export const viewport: Viewport = {
  themeColor: brandColors.night,
};

// The header comes from each part: (app)/layout.tsx adds the ☰, the navbar
// and the bottom nav; /entrar, /sem-acesso and the 404 page show the plain
// header. The first script sets the theme from its cookie before anything
// paints (Slice 7), so the server never reads it and pages stay static;
// suppressHydrationWarning: that script changes <html> before React does.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      className={`${marcellus.variable} ${ysabeau.variable} h-full`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
