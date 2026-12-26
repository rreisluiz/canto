"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { AnswerMark, EditedBy, Mark } from "@/components/kit";
import { PersonName } from "@/components/PersonName";
import { Button } from "@/components/ui/button";
import type { AssignmentWarning } from "@/lib/domain/warnings";
import type { AssignOptions, DayTeam } from "@/lib/queries/programacao";
import { t } from "@/i18n/pt-BR";
import { PositionAssign } from "./PositionAssign";

const copy = t.saturday;

/** The warning beside a name, in a few words; Escalar says it in full. */
function shortWarning(warning: AssignmentWarning): string {
  if (warning.kind === "unavailable") return copy.away;
  const where = [...new Set(warning.labels)].join(", ");
  return warning.kind === "overlapping" ? copy.sameTime(where) : copy.alreadyServes(where);
}

/** Whether a team has something to show on this day. */
const isHere = (team: DayTeam) =>
  team.rows.some(({ cell }) => cell.people.length > 0 || cell.missing > 0);

/**
 * "Equipes": every ministry's part of the day, so whoever plans sees it all.
 * Mine first, with "Escalar"; the others say who edits them.
 */
export function DayTeams({
  eventId,
  teams,
  options,
  canRegister,
  meId,
  facts,
  leads,
}: {
  eventId: string;
  teams: DayTeam[];
  options: AssignOptions;
  canRegister: boolean;
  meId: string;
  facts?: { label: string; value: string }[];
  /** Ids of my ministries: they come first. */
  leads: string[];
}) {
  const [open, setOpen] = useState<{ ministryId: string; positionId: string | null } | null>(null);
  const order = [...teams].sort(
    (a, b) => Number(leads.includes(b.ministryId)) - Number(leads.includes(a.ministryId)),
  );
  const shown = order.filter((team) => isHere(team) || leads.includes(team.ministryId));
  const others = order.filter((team) => !shown.includes(team));

  const openTeam = teams.find((team) => team.ministryId === open?.ministryId);

  return (
    <>
      <div className="flex flex-col">
        {shown.map((team) => (
          <section key={team.ministryId} className="border-t border-line py-4">
            <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-4">
              <h3 className="font-extrabold">{team.ministryName}</h3>
              <EditedBy mine={team.editable} name={team.ministryName} />
            </div>
            <dl>
              {team.rows
                .filter(({ cell }) => cell.people.length > 0 || cell.missing > 0)
                .map(({ position, cell }) => (
                  <div
                    key={position.id}
                    className="grid grid-cols-[minmax(96px,124px)_minmax(0,1fr)] gap-x-3 py-1"
                  >
                    <dt className="text-soft">{position.name}</dt>
                    <dd className="flex flex-col gap-1">
                      {cell.people.map((person) => (
                        <span
                          key={person.personId}
                          className="flex flex-wrap items-center gap-x-3 gap-y-0.5"
                        >
                          <span className="font-bold">
                            <PersonName name={person.personName} isMe={person.personId === meId} />
                          </span>
                          <AnswerMark status={person.status} />
                          {team.editable &&
                            person.warnings.map((warning) => (
                              <Mark key={warning.kind} tone="warn">
                                {shortWarning(warning)}
                              </Mark>
                            ))}
                        </span>
                      ))}
                      {cell.missing > 0 && (
                        <span className="flex flex-wrap items-center gap-x-4 gap-y-2">
                          <Mark tone="danger">
                            {cell.people.length === 0 && cell.missing === 1
                              ? copy.noOne
                              : copy.missingMore(cell.missing)}
                          </Mark>
                          {team.editable && cell.targets.length > 0 && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-auto min-h-11 max-w-full shrink whitespace-normal text-left"
                              onClick={() =>
                                setOpen({ ministryId: team.ministryId, positionId: position.id })
                              }
                            >
                              <Plus aria-hidden />
                              {copy.assign(position.name)}
                            </Button>
                          )}
                        </span>
                      )}
                    </dd>
                  </div>
                ))}
            </dl>
            {!isHere(team) && <p className="text-soft">{copy.noTeams}</p>}
            {team.editable && team.rows.some(({ cell }) => cell.targets.length > 0) && (
              <button
                type="button"
                onClick={() => setOpen({ ministryId: team.ministryId, positionId: null })}
                className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-primary underline decoration-1 underline-offset-4 hover:decoration-2"
              >
                {copy.assignOther}
              </button>
            )}
          </section>
        ))}
      </div>
      {others.length > 0 && (
        <p className="border-t border-line pt-4 text-sm text-soft">
          {copy.otherTeams(others.map((team) => team.ministryName).join(", "))}
        </p>
      )}
      {open && openTeam && (
        <PositionAssign
          key={`${open.ministryId}|${open.positionId}`}
          eventId={eventId}
          team={openTeam}
          positionId={open.positionId}
          options={options}
          canRegister={canRegister}
          meId={meId}
          facts={facts}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}
