import type { Metadata, Viewport } from "next";
import { Fraunces, Inter } from "next/font/google";
import { AppHeader } from "@/components/AppHeader";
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

// The bottom nav lives in (app)/layout.tsx: /entrar and /sem-acesso don't show it.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${fraunces.variable} ${inter.variable} h-full`}>
      <body className="flex min-h-full flex-col">
        <AppHeader />
        {children}
      </body>
    </html>
  );
}
