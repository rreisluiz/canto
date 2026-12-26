"use client";

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Clock, Plus, Trash2 } from "lucide-react";
import { DragList, moved } from "@/components/DragList";
import { EditedBy, ErrorText, Field, LinkButton, Notice, SectionTitle } from "@/components/kit";
import { RowMenu } from "@/components/RowMenu";
import { Button } from "@/components/ui/button";
import { fieldClass, Input } from "@/components/ui/input";
import { attempt, notSent } from "@/lib/attempt";
import { saveMinistry } from "@/lib/actions/ministries";
import { formatDateLong, formatTime } from "@/lib/domain/time";
import { cn } from "@/lib/utils";
import type { MinistryFormData } from "@/lib/queries/ministry-form";
import type { MinistryServes } from "@/lib/queries/people";
import { t } from "@/i18n/pt-BR";

const copy = t.ministryForm;
const SERVES: MinistryServes[] = ["every_celebration", "categories", "one_event", "none"];
const SLOTS = [1, 2, 3, 4, 5, 6, 8, 10, 0];
const MINUTES = [1, 2, 3, 4, 5, 8, 10, 15, 20, 30];

type Position = { id: string; saved: boolean; name: string; slots: number };

const blank = (): Position => ({ id: crypto.randomUUID(), saved: false, name: "", slots: 1 });

/** A radio or checkbox with a title and what it means. */
function Choice({
  type,
  name,
  checked,
  onChange,
  title,
  hint,
}: {
  type: "radio" | "checkbox";
  name?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  title: string;
  hint?: string;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2">
      <input
        type={type}
        name={name}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 size-5 shrink-0 accent-primary"
      />
      <span>
        {title}
        {hint && <span className="block text-sm text-soft">{hint}</span>}
      </span>
    </label>
  );
}

/**
 * A new ministry, or an existing one's name, functions and where it serves.
 * The papyrus card draws the next escala with it, so what the form does is
 * seen before saving. Nothing here removes an escala already made.
 */
export function MinistryForm({ data, asGroup = false }: { data: MinistryFormData; asGroup?: boolean }) {
  const id = useId();
  const router = useRouter();
  const { ministry } = data;
  const [name, setName] = useState(ministry?.name ?? "");
  const [fullName, setFullName] = useState(ministry?.fullName ?? "");
  const [leaderId, setLeaderId] = useState("");
  const [positions, setPositions] = useState<Position[]>(() =>
    ministry
      ? ministry.positions.map((one) => ({ ...one, saved: true }))
      : asGroup
        ? []
        : [{ id: "first", saved: false, name: "", slots: 1 }],
  );
  const [serves, setServes] = useState<MinistryServes>(
    ministry?.serves ?? (asGroup ? "none" : "every_celebration"),
  );
  const [categoryIds, setCategoryIds] = useState(ministry?.categoryIds ?? []);
  const [eventId, setEventId] = useState(ministry?.eventId ?? "");
  const [reserves, setReserves] = useState(false);
  const [moment, setMoment] = useState({
    title: "",
    minutes: 3,
    afterId: data.model.at(-1)?.id ?? "",
  });
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // A moment is reserved once: later it is edited in the celebration's model.
  const canReserve =
    serves === "every_celebration" &&
    data.model.length > 0 &&
    !data.model.some((item) => ministry && item.ministryId === ministry.id);
  const change = (positionId: string, patch: Partial<Position>) =>
    setPositions((now) => now.map((one) => (one.id === positionId ? { ...one, ...patch } : one)));
  const move = (positionId: string, to: number) =>
    setPositions((now) => {
      const order = moved(now.map((one) => one.id), positionId, to);
      return order.flatMap((one) => now.find((position) => position.id === one) ?? []);
    });

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    startTransition(async () => {
      const answer = await attempt(
        () =>
          saveMinistry({
            id: ministry?.id ?? null,
            name,
            fullName,
            leaderId: leaderId || null,
            serves,
            categoryIds,
            eventId: eventId || null,
            positions: positions.map((one) => ({
              id: one.saved ? one.id : null,
              name: one.name,
              slots: one.slots,
            })),
            moment: canReserve && reserves ? { ...moment, title: moment.title || name } : null,
          }),
        notSent,
      );
      if (answer.status === "error") setError(answer.message);
      else router.push(`/gestao/pessoas/ministerios/${answer.id}`);
    });
  };

  const leaderName = data.people.find((person) => person.id === leaderId)?.name;
  const at = data.model.findIndex((item) => item.id === moment.afterId);
  const timeOf = (offset: number) =>
    data.next ? formatTime(new Date(data.next.getTime() + offset * 60_000)) : "";

  return (
    <form onSubmit={submit} className="grid grid-cols-[minmax(0,1fr)] items-start gap-10 xl:grid-cols-[minmax(0,1fr)_400px]">
      <div className="flex min-w-0 flex-col gap-9">
        <section>
          <SectionTitle>{copy.nameAndLeader}</SectionTitle>
          <div className="grid gap-5 md:grid-cols-2">
            <Field label={copy.name} htmlFor={`${id}-name`} hint={copy.nameHint}>
              <Input id={`${id}-name`} required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            {ministry ? (
              <Field label={copy.fullName} htmlFor={`${id}-full`} hint={copy.fullNameHint}>
                <Input id={`${id}-full`} maxLength={120} value={fullName} onChange={(e) => setFullName(e.target.value)} />
              </Field>
            ) : (
              <Field label={copy.leader} htmlFor={`${id}-leader`}>
                <select
                  id={`${id}-leader`}
                  value={leaderId}
                  onChange={(e) => setLeaderId(e.target.value)}
                  className={fieldClass}
                >
                  <option value="">{copy.noLeaderYet}</option>
                  {data.people.map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.name}
                    </option>
                  ))}
                </select>
              </Field>
            )}
          </div>
          {ministry && <p className="mt-3 text-soft">{copy.leadersElsewhere}</p>}
        </section>

        <section className="border-t border-line pt-7">
          <SectionTitle>{copy.positions}</SectionTitle>
          <p className="mb-3 text-soft">{copy.positionsHint}</p>
          <DragList
            items={positions}
            nameOf={(one) => one.name || copy.positions}
            onMove={move}
            render={(one, handle, index) => (
              <div className="flex flex-wrap items-center gap-2 py-1.5 sm:flex-nowrap">
                {handle}
                <Input
                  aria-label={copy.positionName(index + 1)}
                  value={one.name}
                  maxLength={80}
                  onChange={(e) => change(one.id, { name: e.target.value })}
                  className="min-w-0 grow basis-0"
                />
                <select
                  aria-label={copy.slotsOf(one.name)}
                  value={one.slots}
                  onChange={(e) => change(one.id, { slots: Number(e.target.value) })}
                  className={cn(fieldClass, "max-sm:order-1 max-sm:ml-10 sm:w-44")}
                >
                  {[...new Set([...SLOTS, one.slots])].map((n) => (
                    <option key={n} value={n}>
                      {copy.slots(n)}
                    </option>
                  ))}
                </select>
                <RowMenu
                  of={one.name || copy.positionName(index + 1)}
                  actions={[
                    index > 0 && {
                      label: t.kit.moveUp,
                      icon: ArrowUp,
                      onSelect: () => move(one.id, index - 1),
                    },
                    index < positions.length - 1 && {
                      label: t.kit.moveDown,
                      icon: ArrowDown,
                      onSelect: () => move(one.id, index + 1),
                    },
                    {
                      label: copy.removePosition,
                      icon: Trash2,
                      danger: true,
                      onSelect: () => setPositions((now) => now.filter((x) => x.id !== one.id)),
                    },
                  ]}
                />
              </div>
            )}
          />
          <Button
            type="button"
            variant="outline"
            className="mt-3"
            onClick={() => setPositions((now) => [...now, blank()])}
          >
            <Plus aria-hidden />
            {copy.addPosition}
          </Button>
        </section>

        <fieldset className="border-t border-line pt-7">
          <legend className="float-left mb-2 w-full text-section font-extrabold">{copy.serves}</legend>
          <div className="clear-both divide-y divide-line">
            {SERVES.map((one) => (
              <Choice
                key={one}
                type="radio"
                name={`${id}-serves`}
                checked={serves === one}
                onChange={() => setServes(one)}
                title={copy.servesOptions[one].title}
                hint={copy.servesOptions[one].hint}
              />
            ))}
          </div>
          {serves === "categories" && (
            <div role="group" aria-label={copy.whichCategories} className="mt-3 rounded-lg bg-primary/10 px-5 py-3">
              <p className="font-bold">{copy.whichCategories}</p>
              <div className="grid sm:grid-cols-2">
                {data.categories.map((category) => (
                  <Choice
                    key={category.id}
                    type="checkbox"
                    checked={categoryIds.includes(category.id)}
                    onChange={(checked) =>
                      setCategoryIds((now) =>
                        checked ? [...now, category.id] : now.filter((x) => x !== category.id),
                      )
                    }
                    title={category.name}
                  />
                ))}
              </div>
            </div>
          )}
          {serves === "one_event" && (
            <div className="mt-3 rounded-lg bg-primary/10 px-5 py-4">
              <Field label={copy.whichEvent} htmlFor={`${id}-event`}>
                <select
                  id={`${id}-event`}
                  value={eventId}
                  onChange={(e) => setEventId(e.target.value)}
                  className={fieldClass}
                >
                  <option value="">{copy.pickEvent}</option>
                  {data.events.map((event) => (
                    <option key={event.id} value={event.id}>
                      {`${event.title}, ${formatDateLong(event.startsAt)}`}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          )}
        </fieldset>

        {canReserve && (
          <section className="border-t border-line pt-7">
            <SectionTitle>{copy.moment}</SectionTitle>
            <Choice
              type="checkbox"
              checked={reserves}
              onChange={setReserves}
              title={copy.momentCheck}
              hint={copy.momentHint}
            />
            {reserves && (
              <>
                <div className="mt-2 mb-4 grid gap-4 sm:grid-cols-3">
                  <Field label={copy.momentTitle} htmlFor={`${id}-moment`}>
                    <Input
                      id={`${id}-moment`}
                      maxLength={120}
                      value={moment.title}
                      placeholder={name}
                      onChange={(e) => setMoment({ ...moment, title: e.target.value })}
                    />
                  </Field>
                  <Field label={copy.momentAfter} htmlFor={`${id}-after`}>
                    <select
                      id={`${id}-after`}
                      value={moment.afterId}
                      onChange={(e) => setMoment({ ...moment, afterId: e.target.value })}
                      className={fieldClass}
                    >
                      {data.model.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.title}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label={copy.momentMinutes} htmlFor={`${id}-minutes`}>
                    <select
                      id={`${id}-minutes`}
                      value={moment.minutes}
                      onChange={(e) => setMoment({ ...moment, minutes: Number(e.target.value) })}
                      className={fieldClass}
                    >
                      {MINUTES.map((n) => (
                        <option key={n} value={n}>
                          {copy.minutes(n)}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
                <Notice tone="papyrus" icon={Clock}>
                  {copy.momentNote}
                </Notice>
              </>
            )}
          </section>
        )}

        <div className="border-t-2 border-primary pt-5">
          {error && (
            <div className="mb-4">
              <ErrorText>{error}</ErrorText>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-soft">{copy.footer}</p>
            <div className="flex gap-3">
              <LinkButton
                href={
                  ministry
                    ? `/gestao/pessoas/ministerios/${ministry.id}`
                    : "/gestao/pessoas/ministerios"
                }
              >
                {t.kit.cancel}
              </LinkButton>
              <Button type="submit" disabled={pending}>
                {pending ? t.kit.saving : ministry ? t.kit.save : copy.create}
              </Button>
            </div>
          </div>
        </div>
      </div>

      <aside className="rounded-xl bg-papyrus p-6 xl:sticky xl:top-20">
        <h2 className="text-section font-extrabold">{copy.preview}</h2>
        {data.next && <p>{copy.previewOf(formatDateLong(data.next))}</p>}
        {name.trim() === "" && positions.every((one) => one.name.trim() === "") ? (
          <p className="mt-4 border-t border-ink/15 pt-4">{copy.previewEmpty}</p>
        ) : (
          <div className="mt-4 border-t border-ink/15 pt-4">
            <p className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <b>{name}</b>
              {leaderName && <EditedBy mine={false} name={leaderName} />}
            </p>
            {positions
              .filter((one) => one.name.trim() !== "")
              .map((one) => (
                <div key={one.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 py-1.5">
                  <span>{one.name}</span>
                  <span className="flex flex-col gap-1.5">
                    {Array.from({ length: Math.min(one.slots, 4) }, (_, n) => (
                      <span
                        key={n}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-md border-[1.5px] border-dashed border-gold bg-page px-3 text-sm font-bold"
                      >
                        <Plus aria-hidden className="size-4" />
                        {copy.assign}
                      </span>
                    ))}
                    {one.slots > 4 && <span className="text-sm">+ {one.slots - 4}</span>}
                  </span>
                </div>
              ))}
          </div>
        )}
        {canReserve && reserves && at >= 0 && (
          <div className="mt-4 border-t border-ink/15 pt-4">
            <p className="mb-2 font-bold">{copy.previewProgram}</p>
            <ol className="flex flex-col gap-1">
              {[data.model[at], null, data.model[at + 1]].map((item, i) =>
                item === undefined ? null : (
                  <li
                    key={item?.id ?? "new"}
                    className={cn(
                      "grid grid-cols-[60px_minmax(0,1fr)] rounded-md px-3 py-1.5",
                      item === null && "bg-page",
                    )}
                  >
                    <b className="tabular">
                      {timeOf(
                        item
                          ? item.offset + (i === 2 ? moment.minutes : 0)
                          : (data.model[at + 1]?.offset ?? data.model[at].offset + 5),
                      )}
                    </b>
                    <span>
                      <b>{item ? item.title : moment.title || name}</b>
                      {item === null && <span className="block text-sm">{copy.previewNew}</span>}
                    </span>
                  </li>
                ),
              )}
            </ol>
          </div>
        )}
      </aside>
    </form>
  );
}
