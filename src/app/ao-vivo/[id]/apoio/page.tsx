import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StageScreen } from "@/components/live/StageScreen";
import { loadLiveDay } from "@/lib/queries/live";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.live.stageTitle} · ${t.app.name}` };

/** The stage's TV: the projection and the countdown (docs/FEATURES.md, "Ao vivo"). */
export default function StagePage({ params }: PageProps<"/ao-vivo/[id]/apoio">) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-black" />}>
      <Stage params={params} />
    </Suspense>
  );
}

async function Stage({ params }: Pick<PageProps<"/ao-vivo/[id]/apoio">, "params">) {
  const day = await loadLiveDay((await params).id);
  if (!day) notFound();
  return <StageScreen day={day} now={new Date()} />;
}
