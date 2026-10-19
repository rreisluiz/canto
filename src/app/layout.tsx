import type { Metadata, Viewport } from "next";
import { Fraunces, Inter } from "next/font/google";
import { brandColors } from "@/lib/brand-colors";
import { t } from "@/i18n/pt-BR";
import "./globals.css";

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: t.app.name,
  description: t.app.description,
};

// The browser bar color; the manifest's theme_color only covers the installed app.
export const viewport: Viewport = {
  themeColor: brandColors.chrome,
};

// The header comes from each part: (app)/layout.tsx adds the ☰, the navbar
// and the bottom nav; /entrar, /sem-acesso and the 404 page show the plain
// header.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${fraunces.variable} ${inter.variable} h-full`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
