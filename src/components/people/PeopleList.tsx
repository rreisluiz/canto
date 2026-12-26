"use client";

import { useDeferredValue, useId, useState } from "react";
import Link from "next/link";
import { Field } from "@/components/kit";
import { PersonAccessChip, RoleChip } from "@/components/PersonAccessChip";
import { PersonAvatar } from "@/components/PersonName";
import { fieldClass, Input } from "@/components/ui/input";
import { ACCESS_FILTERS, filterPeople, type AccessFilter, type PersonAccess } from "@/lib/domain/people";
import type { AppRole } from "@/lib/domain/types";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

const { people: copy } = t;

export type PersonRow = {
  id: string;
  name: string;
  photoPath: string | null;
  role: AppRole;
  active: boolean;
  access: PersonAccess;
  ministryIds: string[];
  /** "Louvor, Mídia" */
  teams: string;
  /** "Líder da Recepção. Fotografia" */
  does: string;
  words: string[];
};

/** Pessoas: the list with its search and filters, answered while typing. */
export function PeopleList({
  people,
  teams,
  meId,
}: {
  people: PersonRow[];
  teams: { id: string; name: string }[];
  meId: string;
}) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [ministryId, setMinistryId] = useState("");
  const [access, setAccess] = useState<AccessFilter>("all");
  const list = filterPeople(people, {
    query: useDeferredValue(query),
    ministryId: ministryId || null,
    access,
  });

  return (
    <>
      <div className="mb-5 grid grid-cols-2 gap-4 max-md:[&>:first-child]:col-span-2 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <Field label={copy.searchLabel} htmlFor={`${id}-q`}>
          <Input
            id={`${id}-q`}
            type="search"
            value={query}
            placeholder={copy.searchPlaceholder}
            onChange={(e) => setQuery(e.target.value)}
          />
        </Field>
        <Field label={copy.ministryFilter} htmlFor={`${id}-ministry`}>
          <select
            id={`${id}-ministry`}
            value={ministryId}
            onChange={(e) => setMinistryId(e.target.value)}
            className={fieldClass}
          >
            <option value="">{copy.allMinistries}</option>
            {teams.map((team) => (
              <option key={team.id} value={team.id}>
                {team.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label={copy.accessFilterLabel} htmlFor={`${id}-access`}>
          <select
            id={`${id}-access`}
            value={access}
            onChange={(e) => setAccess(e.target.value as AccessFilter)}
            className={fieldClass}
          >
            {ACCESS_FILTERS.map((one) => (
              <option key={one} value={one}>
                {copy.accessFilters[one]}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <p role="status" className="mb-2 text-sm text-soft">
        {list.length === 0
          ? people.length === 0
            ? copy.emptyAll
            : copy.empty
          : copy.found(list.length)}
      </p>
      <ul className="border-b border-line">
        {list.map((person) => (
          <li
            key={person.id}
            className="relative grid min-h-[72px] grid-cols-[44px_minmax(0,1fr)] items-center gap-x-4 gap-y-1 border-t border-line py-2.5 hover:bg-sunken/60 md:grid-cols-[44px_minmax(0,1.1fr)_minmax(0,1.3fr)_260px]"
          >
            <PersonAvatar name={person.name} photoPath={person.photoPath} size="nav" />
            <div className="min-w-0">
              <Link
                href={`/gestao/pessoas?pessoa=${person.id}`}
                scroll={false}
                className="font-extrabold after:absolute after:inset-0"
              >
                <span className={cn(person.id === meId && "rounded-sm bg-mine px-1.5")}>
                  {person.name}
                </span>
              </Link>
              <p className="text-sm text-soft">{person.teams || copy.noTeams}</p>
            </div>
            <p className={cn("max-md:col-start-2 max-md:text-sm", !person.does && "max-md:hidden")}>
              {person.does}
            </p>
            <span className="flex flex-wrap items-center gap-2 max-md:col-start-2 md:justify-end">
              <RoleChip role={person.role} />
              <PersonAccessChip access={person.access} active={person.active} />
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}
