import { ViewTransition } from "react";
import type { Metadata } from "next";
import { PublicFooter } from "@/components/public/PublicFooter";
import { PublicHeader } from "@/components/public/PublicHeader";

// The pages anyone opens without a login: the community's page, the Agenda
// and the Canto Diário. They never read the session, so the server caches
// them for everyone. Not in search engines until launch (docs/LAUNCH.md).
export const metadata: Metadata = {
  robots: { index: false, follow: false },
  openGraph: {
    siteName: "Canto",
    locale: "pt_BR",
    images: [{ url: "/compartilhar-canto.png", width: 1200, height: 630 }],
  },
};

export default function PublicLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <PublicHeader />
      <main className="w-full flex-1 animate-page-in">
        <ViewTransition default="public-page">
          <div>{children}</div>
        </ViewTransition>
      </main>
      <PublicFooter />
    </>
  );
}
