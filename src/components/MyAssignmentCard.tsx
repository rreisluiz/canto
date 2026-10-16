import { AssignmentStatusBadge } from "@/components/StatusBadge";
import { combinedStatus, groupTeamByMinistry } from "@/lib/domain/assignments";
import { guidelineItems } from "@/lib/domain/ministries";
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
  const groups = groupTeamByMinistry(mine);
  const guidelines = groups
    .map(({ ministry }) => ({ ministry, items: guidelineItems(ministry.guidelines) }))
    .filter(({ items }) => items.length > 0);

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
        {groups
          .flatMap(({ people }) => people.flatMap((person) => person.assignments))
          .map((a) => (
            <li key={a.id}>
              {a.ministry.name} · <strong className="font-semibold text-ink">{a.position.name}</strong>
              {a.itemTitle && ` — ${a.itemTitle}`}
            </li>
          ))}
      </ul>

      {guidelines.map(({ ministry, items }) => (
        <details key={ministry.id} className="text-sm leading-5">
          <summary className="flex min-h-11 cursor-pointer items-center font-medium focus-visible:outline-2 focus-visible:outline-brass">
            {t.myAssignment.guidelines(ministry.name)}
          </summary>
          <ul className="flex list-disc flex-col gap-1 pb-1 pl-5">
            {items.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        </details>
      ))}

      {children}
    </section>
  );
}
