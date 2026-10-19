import { MessageCircle } from "lucide-react";
import { PersonChip } from "@/components/PersonName";
import { AssignmentStatusIcon } from "@/components/StatusBadge";
import type { TeamGroup } from "@/lib/domain/assignments";
import { assignmentStatusLabel } from "@/lib/domain/assignments";
import type { AssignmentStatus, TeamAssignment } from "@/lib/domain/types";
import { t } from "@/i18n/pt-BR";

const legend: AssignmentStatus[] = ["confirmed", "pending", "declined"];

/**
 * "Equipe escalada": one row per ministry, its name (stone) on the left and
 * its people on the right as rounded labels (photo, status icon, name). A
 * legend gives the words.
 * `waLinks` (leaders) adds a WhatsApp icon after each person who has one:
 * their `wa.me` chat with the message filled in. Not printed.
 */
export function TeamList<A extends TeamAssignment>({
  groups,
  meId,
  waLinks,
}: {
  groups: TeamGroup<A>[];
  /** The logged-in person: their name is highlighted. */
  meId: string;
  /** Person id → `wa.me` link with their personal message. */
  waLinks?: Record<string, string>;
}) {
  return (
    <div className="flex flex-col gap-2">
      <ul className="stagger rounded-[12px] border border-hairline bg-paper">
        {groups.map(({ ministry, people }) => (
          <li
            key={ministry.id}
            className="flex justify-between gap-3 border-t border-hairline px-4 py-3 break-inside-avoid first:border-t-0 print:py-1.5"
          >
            <span className="text-sm leading-5 text-stone">{ministry.name}</span>
            <ul className="flex flex-wrap justify-end gap-1.5 font-medium">
              {people.map((person) => (
                <li key={person.personId} className="inline-flex max-w-full">
                  <PersonChip
                    name={person.personName}
                    photoPath={person.assignments[0].personPhoto}
                    isMe={person.personId === meId}
                    before={<AssignmentStatusIcon status={person.status} />}
                    after={
                      waLinks?.[person.personId] && (
                        // The icon is 16 px; ::after grows the touch area to 44 px.
                        <a
                          href={waLinks[person.personId]}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`${t.whatsapp.sendTo(person.personName)} ${t.common.opensInNewTab}`}
                          className="no-print relative inline-flex text-stone after:absolute after:-inset-3.5 hover:text-ink focus-visible:outline-2 focus-visible:outline-brass"
                        >
                          <MessageCircle aria-hidden className="size-4" />
                        </a>
                      )
                    }
                  />
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      {/* Screen readers already hear each person's status, so they skip this. */}
      <p
        aria-hidden
        className="flex flex-wrap gap-x-3 gap-y-1 text-xs leading-4 font-medium text-stone"
      >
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
