import type { Metadata } from "next";
import { PublicHeader } from "@/components/PublicHeader";

// The public agenda: no login, no navbar, nothing about the visitor. Not in
// search engines until launch (docs/LAUNCH.md decides, Slice 7).
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function AgendaLayout({ children }: LayoutProps<"/agenda">) {
  return (
    <>
      <PublicHeader />
      <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <div className="flex animate-page-in flex-col gap-6">{children}</div>
      </main>
    </>
  );
}
