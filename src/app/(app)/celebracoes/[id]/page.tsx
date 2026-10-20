import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { BackLink } from "@/components/BackLink";
import { CommentsSection } from "@/components/CommentsSection";
import { Loading } from "@/components/Loading";
import { StatusMessage } from "@/components/StatusMessage";
import { getAccess, requirePerson } from "@/lib/auth";
import { canEditEvent, canEditProgram } from "@/lib/domain/access";
import { canViewProgram } from "@/lib/domain/visibility";
import { loadCelebrationShare } from "@/lib/queries/share";
import { loadCelebration } from "@/lib/queries/celebration";
import { loadComments } from "@/lib/queries/comments";
import { t } from "@/i18n/pt-BR";
import { CelebrationView } from "../CelebrationView";

export const metadata: Metadata = { title: `${t.celebrations.detailTitle} · ${t.app.name}` };

// One celebration, opened from the calendar or Minhas escalas. The back link
// shows at once; the session, the URL and the queries stream in behind this
// page's own Suspense.
export default function CelebrationPage({ params, searchParams }: PageProps<"/celebracoes/[id]">) {
  return (
    <div className="flex flex-col gap-6 print:gap-4">
      <BackLink fallbackHref="/celebracoes" />
      <Suspense fallback={<Loading />}>
        <Celebration params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Celebration({ params, searchParams }: PageProps<"/celebracoes/[id]">) {
  const person = await requirePerson();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const [celebration, access, query, comments] = await Promise.all([
    loadCelebration(id, person),
    getAccess(),
    searchParams,
    loadComments(id),
  ]);
  if (!celebration) notFound();
  return (
    <>
      <StatusMessage params={query} />
      <CelebrationView
        celebration={celebration}
        person={person}
        agora={query.agora}
        canEdit={canEditProgram(access, celebration.organizerId, celebration.fixed)}
        canReactivate={canEditEvent(access, celebration.organizerId, celebration.fixed)}
        share={
          access.canManage && celebration.event.status === "scheduled"
            ? await loadCelebrationShare(celebration)
            : null
        }
        programVisible={canViewProgram({
          published: celebration.programPublishedAt !== null,
          isAdmin: access.isAdmin,
          isLeader: access.leads.length > 0,
          isAssigned: celebration.mine.length > 0,
        })}
      />
      {/* Under the Cronograma's column on desktop; never printed. */}
      <div className="lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-8">
        <CommentsSection
          eventId={celebration.event.id}
          comments={comments}
          meId={person.id}
          isAdmin={access.isAdmin}
          now={new Date()}
        />
      </div>
    </>
  );
}
