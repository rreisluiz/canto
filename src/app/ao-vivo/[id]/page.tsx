import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LiveConsole } from "@/components/live/LiveConsole";
import { loadLiveDay } from "@/lib/queries/live";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.live.title} · ${t.app.name}` };

// Outside the app's menus on purpose: during the celebration the whole screen
// is the program (docs/FEATURES.md, "Ao vivo").
export default function LivePage({ params }: PageProps<"/ao-vivo/[id]">) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-night" />}>
      <Live params={params} />
    </Suspense>
  );
}

async function Live({ params }: Pick<PageProps<"/ao-vivo/[id]">, "params">) {
  const day = await loadLiveDay((await params).id);
  if (!day) notFound();
  return <LiveConsole day={day} now={new Date()} />;
}
