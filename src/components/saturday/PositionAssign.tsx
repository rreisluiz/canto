"use client";

import { AssignDialog } from "@/components/AssignDialog";
import type { AssignOptions, DayTeam } from "@/lib/queries/programacao";

/**
 * Escalar for one position of a team ("+ Escalar violão": where it is
 * needed), or, with no position, for any of the team's on the whole event.
 */
export function PositionAssign({
  eventId,
  team,
  positionId,
  options,
  canRegister,
  meId,
  facts,
  onClose,
}: {
  eventId: string;
  team: DayTeam;
  positionId: string | null;
  options: AssignOptions;
  canRegister: boolean;
  meId: string;
  facts?: { label: string; value: string }[];
  onClose: () => void;
}) {
  const row = team.rows.find((one) => one.position.id === positionId) ?? team.rows[0];
  const target = positionId
    ? row?.cell.targets[row.cell.defaultTarget]
    : row?.cell.targets.at(-1);
  if (!row || !target) return null;
  const place = (one: typeof target) => ({
    ...one,
    neededPositionId: row.position.id,
    assignments: row.assignments,
  });
  return (
    <AssignDialog
      eventId={eventId}
      target={{
        ...place(target),
        title: positionId ? row.position.name : team.ministryName,
        ...(!positionId && { assignments: team.rows.flatMap((one) => one.assignments) }),
      }}
      places={positionId ? row.cell.targets.map(place) : undefined}
      positions={[
        {
          ministryId: team.ministryId,
          ministry: team.ministryName,
          positions: (positionId ? [row] : team.rows).map((one) => ({
            id: one.position.id,
            name: one.position.name,
          })),
        },
      ]}
      editableMinistryIds={[team.ministryId]}
      options={options}
      canRegister={canRegister}
      meId={meId}
      facts={facts}
      onClose={onClose}
    />
  );
}
