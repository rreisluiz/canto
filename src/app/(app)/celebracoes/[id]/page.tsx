import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Loading } from "@/components/Loading";
import { t } from "@/i18n/pt-BR";
import { CelebrationById } from "../CelebrationById";

export const metadata: Metadata = { title: `${t.celebrations.detailTitle} · ${t.app.name}` };

// One celebration, opened from the calendar or Minhas escalas. The back link
// shows at once; the session, the URL and the queries stream in behind this
// page's own Suspense.
export default function CelebrationPage({ params, searchParams }: PageProps<"/celebracoes/[id]">) {
  return (
    <div>
      <Suspense fallback={<Loading />}>
        <Celebration params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Celebration({ params, searchParams }: PageProps<"/celebracoes/[id]">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  return <CelebrationById id={id} query={await searchParams} />;
}
