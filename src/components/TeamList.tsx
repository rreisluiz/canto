import { PersonName } from "@/components/PersonName";
import { AssignmentStatusIcon } from "@/components/StatusBadge";
import type { TeamGroup } from "@/lib/domain/assignments";
import { assignmentStatusLabel } from "@/lib/domain/assignments";
import type { AssignmentStatus, TeamAssignment } from "@/lib/domain/types";

const legend: AssignmentStatus[] = ["confirmed", "pending", "declined"];

/**
 * "Equipe escalada": one row per ministry, its name (stone) on the left and
 * its people on the right, each with a status icon. A legend gives the words.
 */
export function TeamList<A extends TeamAssignment>({
  groups,
  meId,
}: {
  groups: TeamGroup<A>[];
  /** The logged-in person: their name is highlighted. */
  meId: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      <ul className="rounded-[12px] border border-hairline bg-paper">
        {groups.map(({ ministry, people }) => (
          <li
            key={ministry.id}
            className="flex justify-between gap-3 border-t border-hairline px-4 py-3 break-inside-avoid first:border-t-0 print:py-1.5"
          >
            <span className="text-sm leading-5 text-stone">{ministry.name}</span>
            <ul className="flex flex-wrap justify-end gap-x-3 gap-y-1 text-sm leading-5 font-medium">
              {people.map((person) => (
                <li key={person.personId} className="inline-flex items-center gap-1">
                  <AssignmentStatusIcon status={person.status} />
                  <PersonName name={person.personName} isMe={person.personId === meId} />
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      {/* Screen readers already hear each person's status, so they skip this. */}
      <p aria-hidden className="flex flex-wrap gap-x-3 gap-y-1 text-xs leading-4 font-medium text-stone">
        {legend.map((status) => (
          <span key={status} className="inline-flex items-center gap-1">
            <AssignmentStatusIcon status={status} />
            {assignmentStatusLabel(status)}
          </span>
        ))}
      </p>
    </div>
  );
}
