import { MinistryGuidelines } from "@/components/MinistryGuidelines";
import { AssignmentStatusBadge } from "@/components/StatusBadge";
import { combinedStatus, groupTeamByMinistry, inTeamOrder } from "@/lib/domain/assignments";
import type { TeamAssignment } from "@/lib/domain/types";
import type { CelebrationAssignment } from "@/lib/queries/celebration";
import { t } from "@/i18n/pt-BR";

/**
 * "Você está escalado": my assignments in this celebration, one line each
 * ("Mensagem · Oração — Oração final"), their combined status, and each of my
 * ministries' Orientações (collapsed). Not printed.
 */
export function MyAssignmentCard({
  mine,
  children,
}: {
  mine: CelebrationAssignment[];
  /** The answer buttons, when I can still answer. */
  children?: React.ReactNode;
}) {
  return (
    <section
      aria-labelledby="minha-escala"
      className="no-print flex flex-col gap-3 rounded-[12px] border border-hairline bg-paper p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id="minha-escala" className="text-[15px] leading-[22px] font-medium">
          {t.myAssignment.title}
        </h2>
        <AssignmentStatusBadge status={combinedStatus(mine.map((a) => a.status))} />
      </div>

      <ul className="flex flex-col gap-1 text-sm leading-5 text-stone">
        {inTeamOrder(mine).map((a) => (
          <li key={a.id}>
            <AssignmentLine assignment={a} />
          </li>
        ))}
      </ul>

      <MinistryGuidelines ministries={groupTeamByMinistry(mine).map((group) => group.ministry)} />

      {children}
    </section>
  );
}

/** "Mensagem · **Oração** — Oração final": ministry, position, and the item when there is one. */
export function AssignmentLine({
  assignment: a,
}: {
  assignment: TeamAssignment & { itemTitle: string | null };
}) {
  return (
    <>
      {a.ministry.name} · <strong className="font-semibold text-ink">{a.position.name}</strong>
      {a.itemTitle && ` — ${a.itemTitle}`}
    </>
  );
}
