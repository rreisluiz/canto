import { MessageCircle } from "lucide-react";
import { AnswerMark } from "@/components/kit";
import { PersonName } from "@/components/PersonName";
import type { TeamGroup } from "@/lib/domain/assignments";
import type { TeamAssignment } from "@/lib/domain/types";
import { t } from "@/i18n/pt-BR";

/**
 * "Equipe escalada": each ministry with its positions on the left and the
 * people on the right, my name on gold. An answer shows only when it is not
 * a yes (`answers`: leaders see all). `waLinks` (leaders) adds the person's
 * WhatsApp chat with the message filled in; not printed.
 */
export function TeamList<A extends TeamAssignment>({
  groups,
  meId,
  waLinks,
  answers = false,
}: {
  groups: TeamGroup<A>[];
  meId: string;
  /** Person id → `wa.me` link with their personal message. */
  waLinks?: Record<string, string>;
  answers?: boolean;
}) {
  return (
    <ul>
      {groups.map(({ ministry, people }) => {
        const jobs = Map.groupBy(
          people.flatMap((p) => p.assignments.map((a) => ({ person: p, a }))),
          ({ a }) => a.position.name,
        );
        return (
          <li key={ministry.id} className="border-t border-line py-4 break-inside-avoid print:py-1.5">
            <h3 className="mb-2 font-bold">{ministry.name}</h3>
            <dl className="grid grid-cols-[minmax(96px,140px)_minmax(0,1fr)] gap-x-4 gap-y-2">
              {[...jobs].map(([position, rows]) => (
                <div key={position} className="contents">
                  <dt className="text-soft">{position}</dt>
                  <dd className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    {rows
                      .filter(({ a }, i) => rows.findIndex((r) => r.a.personId === a.personId) === i)
                      .map(({ person, a }) => (
                        <span key={person.personId} className="inline-flex flex-wrap items-center gap-x-2">
                          <PersonName name={person.personName} isMe={person.personId === meId} />
                          {(answers || a.status === "declined") && <AnswerMark status={a.status} />}
                          {waLinks?.[person.personId] && (
                            <a
                              href={waLinks[person.personId]}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`${t.whatsapp.sendTo(person.personName)} ${t.common.opensInNewTab}`}
                              className="no-print relative inline-flex text-primary after:absolute after:-inset-3"
                            >
                              <MessageCircle aria-hidden className="size-5" />
                            </a>
                          )}
                        </span>
                      ))}
                  </dd>
                </div>
              ))}
            </dl>
          </li>
        );
      })}
    </ul>
  );
}
