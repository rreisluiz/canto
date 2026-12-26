"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { ErrorText, Field } from "@/components/kit";
import { Sheet } from "@/components/Sheet";
import { useAction } from "@/components/useAction";
import { Button } from "@/components/ui/button";
import { fieldClass } from "@/components/ui/input";
import { giveAccess } from "@/lib/actions/access";
import { ACCESS_AREAS, type AccessArea, type AccessLevel } from "@/lib/domain/access";
import { AREA_LEVELS, levelFor } from "@/lib/domain/grants";
import { firstName } from "@/lib/domain/people";
import { t } from "@/i18n/pt-BR";

const { accessPage: copy } = t;
const { form } = copy;

/** "Dar um acesso": who, which area, how far, and in words what changes. */
export function GiveAccess({
  people,
  teams,
  personId: initial,
  backHref,
}: {
  people: { id: string; name: string; teams: string; hasLogin: boolean }[];
  teams: { id: string; name: string }[];
  personId: string | null;
  backHref: string;
}) {
  const id = useId();
  const router = useRouter();
  const [personId, setPersonId] = useState(initial ?? "");
  const [area, setArea] = useState<AccessArea>("agenda");
  const [level, setLevel] = useState<AccessLevel>("edit");
  const [ministryId, setMinistryId] = useState(teams[0]?.id ?? "");
  const { pending, error, run } = useAction();
  const close = () => router.push(backHref, { scroll: false });
  const person = people.find((one) => one.id === personId);
  const team = teams.find((one) => one.id === ministryId);
  const target = area === "schedules" && team ? copy.schedulesOf(team.name) : copy.named[area];

  return (
    <Sheet open onClose={close} title={copy.give}>
      <form
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          run(() => giveAccess({ personId, area, level, ministryId }), close);
        }}
      >
        <Field label={form.person} htmlFor={`${id}-person`}>
          <select
            id={`${id}-person`}
            required
            value={personId}
            onChange={(e) => setPersonId(e.target.value)}
            className={fieldClass}
          >
            <option value="">{form.pickPerson}</option>
            {people.map((one) => (
              <option key={one.id} value={one.id}>
                {one.teams ? `${one.name} (${one.teams})` : one.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label={form.area} htmlFor={`${id}-area`}>
          <select
            id={`${id}-area`}
            value={area}
            onChange={(e) => {
              const next = e.target.value as AccessArea;
              setArea(next);
              setLevel(levelFor(next, level));
            }}
            className={fieldClass}
          >
            {ACCESS_AREAS.map((one) => (
              <option key={one} value={one}>
                {copy.areas[one]}
              </option>
            ))}
          </select>
        </Field>
        {area === "schedules" && (
          <Field label={form.ministry} htmlFor={`${id}-ministry`}>
            <select
              id={`${id}-ministry`}
              value={ministryId}
              onChange={(e) => setMinistryId(e.target.value)}
              className={fieldClass}
            >
              {teams.map((one) => (
                <option key={one.id} value={one.id}>
                  {one.name}
                </option>
              ))}
            </select>
          </Field>
        )}
        <fieldset>
          <legend className="mb-1 font-bold">{form.level}</legend>
          {AREA_LEVELS[area].map((one) => (
            <label key={one} className="flex cursor-pointer items-start gap-3 border-t border-line py-2">
              <input
                type="radio"
                name={`${id}-level`}
                checked={level === one}
                onChange={() => setLevel(one)}
                className="mt-1 size-5 shrink-0 accent-primary"
              />
              <span>
                {form.levels[one].title}
                <span className="block text-sm text-soft">{form.levels[one].hint}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <div className="rounded-lg bg-primary/10 px-5 py-4">
          <p className="font-extrabold">
            {form.will(person ? firstName(person.name) : form.someone, `${form.verbs[level]} ${target}`)}
          </p>
          <p>{form.can[`${area}.${level}`]}</p>
          <p className="mt-1 text-sm">{form.not}</p>
          {person && !person.hasLogin && <p className="mt-1 text-sm">{form.noLogin}</p>}
        </div>
        {error && <ErrorText>{error}</ErrorText>}
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={pending}>
            {pending ? t.kit.saving : form.submit}
          </Button>
          <Button type="button" variant="outline" onClick={close}>
            {t.kit.cancel}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
