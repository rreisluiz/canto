import type { TeamAssignment } from "@/lib/domain/types";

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
