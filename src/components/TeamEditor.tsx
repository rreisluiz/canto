"use client";

import { useId, useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { CircleAlert, CircleCheck, Lock, Plus, UserRoundPlus, X } from "lucide-react";
import { Disclosure } from "@/components/Disclosure";
import { PersonChip } from "@/components/PersonName";
import { Button } from "@/components/ui/button";
import { Command, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import {
  addPosition,
  addToTeam,
  removeFromTeam,
  renamePosition,
  setPersonPosition,
  setTeamLeader,
  type TeamResult,
} from "@/lib/actions/teams";
import { searchPeople } from "@/lib/domain/people";
import type { TeamRow } from "@/lib/domain/team";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

const { teams: copy } = t;
const secondary =
  "h-11 border-hairline bg-paper text-[15px] text-ink shadow-none hover:bg-paper-sunk";
const control =
  "min-h-11 w-full rounded-[8px] border border-hairline bg-paper px-3 text-[15px] text-ink focus-visible:outline-2 focus-visible:outline-brass";
/** How many matches the add picker shows while typing. */
const MAX_MATCHES = 8;

type Candidate = { id: string; name: string; photoPath: string | null };

/** A checkbox with a 44 px touch area; its label is for screen readers. */
function Check({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="inline-flex size-11 cursor-pointer items-center justify-center rounded-[8px] hover:bg-paper-sunk has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-brass">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="size-[18px] accent-[var(--ink)]"
      />
      <span className="sr-only">{label}</span>
    </label>
  );
}

/** A marked cell in the read-only grid: ✓ with its words for screen readers. */
function Mark({ label, on }: { label: string; on: boolean }) {
  if (!on) return <span className="sr-only">{`${label}: —`}</span>;
  return (
    <>
      <CircleCheck aria-hidden className="mx-auto size-4 text-olive" />
      <span className="sr-only">{label}</span>
    </>
  );
}

/**
 * A ministry's or group's team (mockup "Gestão · Ministérios e grupos"):
 * one row per person (photo and name, leaders first) with "Líder" and a
 * column per position. With `editable` (its leaders and admin) each
 * checkbox saves on change with a quiet "Salvo", × removes someone (asked
 * first), and "Adicionar pessoa a …" picks a registered person; nobody is
 * created here (people are registered in Pessoas). The last leader stays
 * unless the admin changes it. Groups show Líder only. The admin also adds
 * and renames positions. Read-only for other leaders, with the lock.
 */
export function TeamEditor({
  team,
  rows,
  candidates,
  editable,
  isAdmin,
  canRegister,
  meId,
}: {
  team: { id: string; name: string; isGroup: boolean; positions: { id: string; name: string }[] };
  rows: TeamRow[];
  /** Active registered people not in the team yet. */
  candidates: Candidate[];
  editable: boolean;
  isAdmin: boolean;
  /** Secretaria or admin: "Cadastrar em Pessoas" when the search finds nobody. */
  canRegister: boolean;
  meId: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(0);
  const [removing, setRemoving] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [pending, startTransition] = useTransition();
  const [optimistic, setOptimistic] = useOptimistic(
    new Map<string, boolean>(),
    (state, [key, value]: [string, boolean]) => new Map(state).set(key, value),
  );

  const leaderIds = rows.filter((row) => row.isLeader).map((row) => row.personId);
  const run = (action: () => Promise<TeamResult>, optimisticKey?: [string, boolean]) =>
    startTransition(async () => {
      setError(null);
      if (optimisticKey) setOptimistic(optimisticKey);
      const answer = await action();
      if (answer.status === "error") setError(answer.message);
      else setSaved((n) => n + 1);
    });
  const value = (key: string, server: boolean) => optimistic.get(key) ?? server;

  const matches =
    query.trim() === "" ? [] : searchPeople(candidates, query).slice(0, MAX_MATCHES);
  const columns = team.isGroup ? [] : team.positions;

  return (
    <div className="flex flex-col gap-4">
      {rows.length === 0 ? (
        <p className="px-4 text-[15px] leading-[22px] text-stone">
          {team.isGroup ? copy.emptyGroup : copy.empty}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-max border-collapse text-sm leading-5">
            <thead>
              <tr className="border-b border-hairline text-xs leading-4 font-semibold text-stone">
                <th scope="col" className="sticky left-0 z-[1] bg-paper px-4 py-2 text-left">
                  {copy.person}
                </th>
                <th scope="col" className="px-1 py-2 text-center">
                  {copy.leader}
                </th>
                {columns.map((position) => (
                  <th key={position.id} scope="col" className="px-1 py-2 text-center">
                    {position.name}
                  </th>
                ))}
                {editable && (
                  <th scope="col" className="px-2 py-2">
                    <span className="sr-only">{copy.removeConfirm}</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const leaderKey = `leader:${row.personId}`;
                const lastLeader = row.isLeader && leaderIds.length === 1 && !isAdmin;
                return [
                  <tr key={row.personId} className="border-t border-hairline first:border-t-0">
                    <th
                      scope="row"
                      className="sticky left-0 z-[1] bg-paper px-4 py-1.5 text-left font-normal"
                    >
                      <span className="flex items-center gap-2">
                        <PersonChip
                          name={row.name}
                          photoPath={row.photoPath}
                          isMe={row.personId === meId}
                        />
                        {!row.active && (
                          <span className="text-xs text-stone">· {copy.inactive}</span>
                        )}
                      </span>
                    </th>
                    <td className="px-1 text-center">
                      {editable && !lastLeader ? (
                        <Check
                          label={`${row.name}: ${copy.leader}`}
                          checked={value(leaderKey, row.isLeader)}
                          onChange={(checked) =>
                            run(
                              () =>
                                setTeamLeader({
                                  ministryId: team.id,
                                  personId: row.personId,
                                  isLeader: checked,
                                }),
                              [leaderKey, checked],
                            )
                          }
                        />
                      ) : editable && lastLeader ? (
                        <span
                          title={copy.lastLeader}
                          className="inline-flex size-11 items-center justify-center text-stone"
                        >
                          <Lock aria-hidden className="size-4" />
                          <span className="sr-only">{`${row.name}: ${copy.leader}. ${copy.lastLeader}`}</span>
                        </span>
                      ) : (
                        <Mark label={`${row.name}: ${copy.leader}`} on={row.isLeader} />
                      )}
                    </td>
                    {columns.map((position) => {
                      const key = `position:${position.id}:${row.personId}`;
                      const fills = row.positionIds.includes(position.id);
                      return (
                        <td key={position.id} className="px-1 text-center">
                          {editable ? (
                            <Check
                              label={`${row.name}: ${position.name}`}
                              checked={value(key, fills)}
                              onChange={(checked) =>
                                run(
                                  () =>
                                    setPersonPosition({
                                      positionId: position.id,
                                      personId: row.personId,
                                      fills: checked,
                                    }),
                                  [key, checked],
                                )
                              }
                            />
                          ) : (
                            <Mark label={`${row.name}: ${position.name}`} on={fills} />
                          )}
                        </td>
                      );
                    })}
                    {editable && (
                      <td className="px-2 text-right">
                        {!lastLeader && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={copy.remove(row.name, team.name)}
                            onClick={() => {
                              setError(null);
                              setRemoving(row.personId);
                            }}
                            className="size-11 text-stone hover:bg-paper-sunk hover:text-wine"
                          >
                            <X aria-hidden />
                          </Button>
                        )}
                      </td>
                    )}
                  </tr>,
                  removing === row.personId && (
                    <tr key={`${row.personId}-remove`}>
                      <td colSpan={columns.length + 3} className="px-4 pb-3">
                        <div className="sticky left-4 flex max-w-md animate-fade-down flex-col gap-2 rounded-[8px] bg-wine-tint px-3 py-3">
                          <p className="text-sm leading-5 font-semibold text-wine">
                            {copy.removeTitle(row.name, team.name)}
                          </p>
                          <p className="text-sm leading-5 text-ink">{copy.removeBody}</p>
                          <div className="flex gap-2">
                            <Button
                              type="button"
                              disabled={pending}
                              onClick={() =>
                                run(() =>
                                  removeFromTeam({ ministryId: team.id, personId: row.personId }),
                                )
                              }
                              className="h-11 bg-wine text-[15px] text-paper hover:bg-wine/90"
                            >
                              {copy.removeConfirm}
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              onClick={() => setRemoving(null)}
                              className="h-11 text-[15px]"
                            >
                              {copy.keep}
                            </Button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ),
                ];
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex min-h-5 flex-col gap-1 px-4" aria-live="polite">
        {error ? (
          <p role="alert" className="flex items-start gap-1.5 text-sm leading-5 text-wine">
            <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
            {error}
          </p>
        ) : (
          saved > 0 && (
            <p key={saved} role="status" className="inline-flex items-center gap-1.5 text-sm text-olive">
              <CircleCheck aria-hidden className="size-4 animate-pop" />
              {copy.saved}
            </p>
          )
        )}
        {!team.isGroup && <p className="text-xs leading-4 text-stone">{copy.positionsHint}</p>}
      </div>

      {editable && (
        <div className="flex flex-col gap-2 px-4">
          <p className="text-sm leading-5 font-medium">{copy.addPerson(team.name)}</p>
          <Command
            label={copy.addPerson(team.name)}
            shouldFilter={false}
            className="h-auto max-w-md rounded-[8px] border border-hairline bg-paper has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-brass"
          >
            <CommandInput
              value={query}
              onValueChange={setQuery}
              placeholder={copy.addPlaceholder}
              className="h-11 text-[15px]"
            />
            {query.trim() !== "" && (
              <CommandList>
                {matches.length === 0 && (
                  <div className="flex flex-col gap-1 px-3 py-3 text-sm leading-5 text-stone">
                    <p>{copy.notFound}</p>
                    {canRegister ? (
                      <Link
                        href={`/gestao/pessoas?novo=1&nome=${encodeURIComponent(query.trim())}`}
                        className="self-start font-medium text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-brass"
                      >
                        {copy.registerLink}
                      </Link>
                    ) : (
                      <p>{copy.notFoundLeader}</p>
                    )}
                  </div>
                )}
                {matches.map((person) => (
                  <CommandItem
                    key={person.id}
                    value={person.id}
                    disabled={pending}
                    onSelect={() =>
                      run(async () => {
                        const answer = await addToTeam({ ministryId: team.id, personId: person.id });
                        if (answer.status === "ok") setQuery("");
                        return answer;
                      })
                    }
                    className="flex min-h-11 items-center gap-2 px-3 text-[15px]"
                  >
                    <UserRoundPlus aria-hidden className="size-4 text-stone" />
                    <PersonChip
                      name={person.name}
                      photoPath={person.photoPath}
                      isMe={person.id === meId}
                    />
                  </CommandItem>
                ))}
              </CommandList>
            )}
          </Command>
        </div>
      )}

      {isAdmin && !team.isGroup && <PositionsAdmin team={team} />}
    </div>
  );
}

/** Admin: the ministry's positions, renamed in place, and "+ Função". */
function PositionsAdmin({
  team,
}: {
  team: { id: string; name: string; positions: { id: string; name: string }[] };
}) {
  const id = useId();
  const [names, setNames] = useState(() => new Map(team.positions.map((p) => [p.id, p.name])));
  const [newName, setNewName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const run = (action: () => Promise<TeamResult>, after?: () => void) =>
    startTransition(async () => {
      setError(null);
      const answer = await action();
      if (answer.status === "error") setError(answer.message);
      else after?.();
    });

  return (
    <Disclosure
      summary={<span className="text-sm">{t.teams.positionsTitle}</span>}
      className="border-t border-hairline px-4 pt-2"
      contentClassName="flex flex-col gap-3 pb-2"
    >
      <ul className="flex flex-col gap-2">
        {team.positions.map((position) => {
          const value = names.get(position.id) ?? position.name;
          const changed = value.trim() !== position.name && value.trim() !== "";
          return (
            <li key={position.id} className="flex max-w-md gap-2">
              <Input
                aria-label={t.teams.renamePosition(position.name)}
                value={value}
                maxLength={80}
                onChange={(e) => setNames(new Map(names).set(position.id, e.target.value))}
                className={control}
              />
              {changed && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={pending}
                  onClick={() => run(() => renamePosition({ positionId: position.id, name: value }))}
                  className={cn(secondary, "animate-fade-down")}
                >
                  {t.teams.rename}
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      <div className="flex max-w-md flex-col gap-1.5">
        <label htmlFor={`${id}-new`} className="text-sm leading-5 font-medium">
          {t.teams.newPositionName}
        </label>
        <div className="flex gap-2">
          <Input
            id={`${id}-new`}
            value={newName}
            maxLength={80}
            onChange={(e) => setNewName(e.target.value)}
            className={control}
          />
          <Button
            type="button"
            variant="outline"
            disabled={pending || newName.trim() === ""}
            onClick={() =>
              run(() => addPosition({ ministryId: team.id, name: newName }), () => setNewName(""))
            }
            className={secondary}
          >
            <Plus aria-hidden />
            {t.teams.newPosition}
          </Button>
        </div>
      </div>
      {error && (
        <p role="alert" className="flex items-start gap-1.5 text-sm leading-5 text-wine">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      )}
    </Disclosure>
  );
}
