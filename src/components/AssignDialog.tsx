"use client";

import { useId, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { CircleAlert, TriangleAlert, X } from "lucide-react";
import { PersonAvatar, PersonChip, PersonName } from "@/components/PersonName";
import { Facts, Mark } from "@/components/kit";
import { sheetContent } from "@/components/dialog-panel";
import { AssignmentStatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Command, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { attempt, notSent } from "@/lib/attempt";
import { addAssignment, removeAssignment, type AssignResult } from "@/lib/actions/assignments";
import { candidatePeople } from "@/lib/domain/assignments";
import { searchPeople } from "@/lib/domain/people";
import { formatTimeRange } from "@/lib/domain/time";
import { assignmentWarnings, warningText } from "@/lib/domain/warnings";
import type { AssignOptions, EditorAssignment, PositionGroup } from "@/lib/queries/programacao";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";
import { fieldClass } from "@/components/ui/input";

const { assign } = t;

const control = fieldClass;
const caption = "font-bold";

/** What is being staffed: one program item, or the whole event (`itemId` null). */
export type AssignTarget = {
  itemId: string | null;
  title: string;
  startsAt: Date;
  endsAt: Date;
  /** The item's "Função necessária": the position chosen first. */
  neededPositionId: string | null;
  assignments: EditorAssignment[];
};

function Warnings({ lines }: { lines: string[] }) {
  if (lines.length === 0) return null;
  return (
    <ul className="flex flex-col gap-0.5">
      {lines.map((line) => (
        <li key={line} className="flex items-start gap-1.5 text-xs font-bold text-warn">
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {line}
        </li>
      ))}
    </ul>
  );
}

/**
 * "Escalar" for one item or the whole event (a bottom sheet on phones): who
 * is assigned here, with status, warnings and Remover (asks first) for my
 * ministries; then a position (only ministries I lead, or all for the
 * admin) and a person: who fills it (`person_positions`), alphabetical, or
 * everyone with "Mostrar todas as pessoas". Choosing saves at once, as
 * pending. Warnings ("Horários coincidem", "Indisponível de …") never block,
 * hide or reorder anyone. From a schedule grid's cell, `places` lists where
 * to put someone (the items that need the position, and the whole event),
 * with an "Em" choice when there are several; `target` is the first one.
 */
export function AssignDialog({
  eventId,
  target: firstTarget,
  places,
  positions,
  editableMinistryIds,
  options,
  canRegister = false,
  meId,
  facts,
  onClose,
}: {
  eventId: string;
  target: AssignTarget;
  /** A grid cell's choices of where to assign (includes `target`). */
  places?: AssignTarget[];
  /** Positions I may fill: my ministries only. */
  positions: PositionGroup[];
  editableMinistryIds: string[];
  options: AssignOptions;
  /** Secretaria or admin: "Cadastrar em Pessoas" when the search finds nobody. */
  canRegister?: boolean;
  meId: string;
  /** "Contexto do dia", to choose knowing what the day is. */
  facts?: { label: string; value: string }[];
  onClose: () => void;
}) {
  const id = useId();
  const [placeIndex, setPlaceIndex] = useState(() =>
    Math.max(places?.findIndex((place) => place.itemId === firstTarget.itemId) ?? 0, 0),
  );
  const target = places?.[placeIndex] ?? firstTarget;
  const firstPosition = positions[0]?.positions[0]?.id ?? "";
  const allowed = new Set(positions.flatMap((g) => g.positions.map((p) => p.id)));
  const [positionId, setPositionId] = useState(
    target.neededPositionId && allowed.has(target.neededPositionId)
      ? target.neededPositionId
      : firstPosition,
  );
  const [query, setQuery] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const searchRef = useRef<HTMLInputElement>(null);

  const warningsFor = (personId: string, forPosition: string) =>
    assignmentWarnings(
      personId,
      { eventId, positionId: forPosition, startsAt: target.startsAt, endsAt: target.endsAt },
      options.busy,
      options.unavailability,
    ).map(warningText);

  const alreadyHere = target.assignments
    .filter((a) => a.positionId === positionId)
    .map((a) => a.personId);
  const candidates = candidatePeople(
    options.people,
    options.fillers[positionId] ?? [],
    showAll,
    alreadyHere,
  );
  const matches = query.trim() ? searchPeople(candidates, query) : candidates;

  const run = (action: () => Promise<AssignResult>, after?: () => void) =>
    startTransition(async () => {
      setError(null);
      const answer = await attempt(action, notSent);
      if (answer.status === "error") setError(answer.message);
      else after?.();
    });

  const assigned = [...target.assignments].sort(
    (a, b) =>
      a.label.localeCompare(b.label, "pt-BR") || a.personName.localeCompare(b.personName, "pt-BR"),
  );

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          searchRef.current?.focus();
        }}
        className={sheetContent}
      >
        <div className="flex items-center justify-between gap-2 py-4 pr-3 pl-5 lg:pl-7">
          <div className="flex min-w-0 flex-col">
            <DialogTitle className="text-section font-extrabold">
              {assign.title(target.title)}
            </DialogTitle>
            <DialogDescription className="tabular text-sm text-soft">
              {formatTimeRange(target.startsAt, target.endsAt)}
              
            </DialogDescription>
          </div>
          <DialogClose asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={assign.close}
              className="size-11 shrink-0 text-ink hover:bg-sunken"
            >
              <X aria-hidden />
            </Button>
          </DialogClose>
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto pb-8">
          {facts && <Facts items={facts} className="mx-5 mb-5 lg:mx-7" />}
          <section aria-labelledby={`${id}-assigned`} className="flex flex-col gap-1 px-5 pb-3 lg:px-7">
            <h3 id={`${id}-assigned`} className={caption}>
              {assign.assigned}
            </h3>
            {assigned.length === 0 ? (
              <p className="text-sm text-soft">{assign.noneYet}</p>
            ) : (
              <ul className="stagger">
                {assigned.map((a) => {
                  const canRemove = editableMinistryIds.includes(a.ministryId);
                  return (
                    <li
                      key={a.id}
                      className="flex flex-col gap-1 border-t border-line py-2 first:border-t-0"
                    >
                      {removing === a.id ? (
                        <div className="flex flex-col gap-2">
                          <p className="font-bold">
                            {assign.removeTitle(a.personName, a.label)}
                          </p>
                          <p className="text-sm text-soft">{assign.removeBody}</p>
                          <div className="flex gap-2">
                            <Button
                              type="button"
                              disabled={pending}
                              onClick={() =>
                                run(
                                  () => removeAssignment({ assignmentId: a.id }),
                                  () => setRemoving(null),
                                )
                              }
                              className="bg-danger text-surface hover:bg-danger/90"
                            >
                              {pending ? assign.removing : assign.removeConfirm}
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              onClick={() => setRemoving(null)}
                             
                            >
                              {assign.keep}
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-start gap-2">
                          <div className="flex min-w-0 grow flex-col gap-1">
                            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                              <PersonChip
                                name={a.personName}
                                photoPath={a.personPhoto}
                                isMe={a.personId === meId}
                                className="font-medium"
                              />
                              <span className="text-soft">{a.label}</span>
                              <AssignmentStatusBadge status={a.status} />
                            </p>
                            <Warnings
                              lines={
                                a.status === "declined" ? [] : warningsFor(a.personId, a.positionId)
                              }
                            />
                          </div>
                          {canRemove && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={assign.remove(a.personName, a.label)}
                              onClick={() => {
                                setError(null);
                                setRemoving(a.id);
                              }}
                              className="-my-1.5 size-11 shrink-0 text-soft hover:bg-sunken hover:text-danger"
                            >
                              <X aria-hidden />
                            </Button>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {error && (
            <p role="alert" className="flex items-start gap-1.5 px-5 pb-3 lg:px-7 text-sm text-danger">
              <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
              {error}
            </p>
          )}

          {positions.length > 0 && (
            <section className="flex flex-col gap-3 border-t border-line px-5 pt-5 pb-5 lg:px-7">
              {places && places.length > 1 && (
                <div className="flex flex-col gap-1.5">
                  <label htmlFor={`${id}-place`} className="font-bold">
                    {assign.place}
                  </label>
                  <select
                    id={`${id}-place`}
                    value={placeIndex}
                    onChange={(e) => {
                      setPlaceIndex(Number(e.target.value));
                      setError(null);
                    }}
                    className={control}
                  >
                    {places.map((place, i) => (
                      <option key={place.itemId ?? "event"} value={i}>
                        {place.itemId === null
                          ? place.title
                          : `${formatTimeRange(place.startsAt, place.endsAt)}, ${place.title}`}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="flex flex-col gap-1.5">
                <label htmlFor={`${id}-position`} className="font-bold">
                  {assign.position}
                </label>
                <select
                  id={`${id}-position`}
                  value={positionId}
                  onChange={(e) => {
                    setPositionId(e.target.value);
                    setError(null);
                  }}
                  aria-describedby={`${id}-position-hint`}
                  className={control}
                >
                  {positions.map((group) => (
                    <optgroup key={group.ministryId} label={group.ministry}>
                      {group.positions.map((position) => (
                        <option key={position.id} value={position.id}>
                          {position.name === group.ministry
                            ? group.ministry
                            : `${group.ministry}, ${position.name}`}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                <p id={`${id}-position-hint`} className="text-xs text-soft">
                  {assign.otherMinistries}
                </p>
              </div>

              <Command
                label={assign.person}
                shouldFilter={false}
                className="h-auto overflow-visible rounded-md border border-line bg-surface has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-gold [&_[data-slot=command-input-wrapper]]:h-11"
              >
                <CommandInput
                  ref={searchRef}
                  value={query}
                  onValueChange={setQuery}
                  placeholder={assign.searchPeople}
                  className="h-11 text-base"
                />
                <CommandList className="max-h-none">
                  {matches.length === 0 && (
                    <div className="flex flex-col gap-1 px-3 py-3 text-sm text-soft">
                      <p>{candidates.length === 0 && !showAll ? assign.noFillers : assign.noMatch}</p>
                      {/* People are registered in Pessoas, never here (developer, 2026-10-19). */}
                      {query.trim() !== "" &&
                        (canRegister ? (
                          <Link
                            href={`/gestao/pessoas?novo=1&nome=${encodeURIComponent(query.trim())}`}
                            className="self-start font-bold text-primary underline underline-offset-4 focus-visible:outline-3 focus-visible:outline-gold"
                          >
                            {t.teams.registerLink}
                          </Link>
                        ) : (
                          <p>{t.teams.notFoundLeader}</p>
                        ))}
                    </div>
                  )}
                  {matches.map((person) => {
                    const lines = warningsFor(person.id, positionId);
                    return (
                      <CommandItem
                        key={person.id}
                        value={person.id}
                        disabled={pending}
                        onSelect={() =>
                          run(() =>
                            addAssignment({
                              eventId,
                              itemId: target.itemId,
                              positionId,
                              personId: person.id,
                            }),
                          )
                        }
                        className="flex min-h-14 flex-col items-start gap-1 rounded-none border-t border-line px-3 py-3 text-base first:border-t-0"
                      >
                        <span className="flex w-full items-start gap-3">
                          <PersonAvatar name={person.name} photoPath={person.photoPath} size="md" />
                          <span className="flex min-w-0 grow flex-col">
                            <span className="font-bold">
                              <PersonName name={person.name} isMe={person.id === meId} />
                            </span>
                            {!person.hasLogin && (
                              <span className="text-xs text-soft">{t.eventForm.noLogin}</span>
                            )}
                            {lines.length > 0 ? (
                              <Warnings lines={lines} />
                            ) : (
                              <Mark tone="ok">{t.schedule.free}</Mark>
                            )}
                          </span>
                        </span>
                      </CommandItem>
                    );
                  })}
                </CommandList>
              </Command>

              <Button
                type="button"
                variant="ghost"
                onClick={() => setShowAll(!showAll)}
                className={cn(
                  "h-11 self-start text-base font-bold text-primary underline underline-offset-4",
                )}
              >
                {showAll ? assign.showFillers : assign.showAll}
              </Button>
              <p className="text-xs text-soft">
                {pending ? assign.adding : `${assign.newIsPending} ${t.schedule.warnOnly}`}
              </p>
            </section>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
