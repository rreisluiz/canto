import { notFound } from "next/navigation";
import { CommentsSection } from "@/components/CommentsSection";
import { StatusMessage } from "@/components/StatusMessage";
import { getAccess, requirePerson } from "@/lib/auth";
import { canEditEvent, canEditProgram } from "@/lib/domain/access";
import { canViewProgram } from "@/lib/domain/visibility";
import { loadCelebration } from "@/lib/queries/celebration";
import { loadComments } from "@/lib/queries/comments";
import { loadCelebrationShare } from "@/lib/queries/share";
import { CelebrationView } from "./CelebrationView";

/**
 * One celebration with its conversation: /celebracoes/[id], and the
 * Celebração page (today's or the next one).
 */
export async function CelebrationById({
  id,
  query,
}: {
  id: string;
  query: Record<string, string | string[] | undefined>;
}) {
  const person = await requirePerson();
  const [celebration, access, comments] = await Promise.all([
    loadCelebration(id, person),
    getAccess(),
    loadComments(id),
  ]);
  if (!celebration) notFound();
  const extra = { coordinatorId: celebration.coordinatorId };
  return (
    <>
      <StatusMessage params={query} />
      <CelebrationView
        celebration={celebration}
        person={person}
        agora={query.agora}
        canEdit={canEditProgram(access, celebration.organizerId, celebration.fixed, extra)}
        canReactivate={canEditEvent(access, celebration.organizerId, celebration.fixed, extra)}
        mayFollow={access.canManage}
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
      <div className="mt-12 max-w-[860px]">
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
