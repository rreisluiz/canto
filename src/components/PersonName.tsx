import { Fragment } from "react";
import { joinNameParts } from "@/lib/domain/people";
import { t } from "@/i18n/pt-BR";

/**
 * A person's name. The logged-in person's own name is highlighted (bold on a
 * quiet pill, never brass: brass is the one accent) and read as "Luiz (você)".
 * Use it wherever names are listed: team lists, program rows, schedules.
 */
export function PersonName({ name, isMe }: { name: string; isMe: boolean }) {
  if (!isMe) return name;
  return (
    <span className="rounded-[6px] bg-paper-sunk px-1 font-semibold whitespace-nowrap text-ink">
      {name}
      <span className="sr-only"> ({t.common.me})</span>
    </span>
  );
}

/** Names as pt-BR prose ("Pedro e Débora"), with my own name highlighted. */
export function PeopleNames({
  people,
  meId,
}: {
  people: readonly { personId: string; personName: string }[];
  meId: string;
}) {
  return (
    <>
      {joinNameParts(people.map((p) => p.personName)).map((part, i) =>
        part.nameIndex === null ? (
          <Fragment key={i}>{part.text}</Fragment>
        ) : (
          <PersonName key={i} name={part.text} isMe={people[part.nameIndex].personId === meId} />
        ),
      )}
    </>
  );
}
