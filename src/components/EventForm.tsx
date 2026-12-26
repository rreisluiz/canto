"use client";

import { useId, useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import {
  CircleAlert,
  Globe,
  Lock,
  Repeat,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Disclosure } from "@/components/Disclosure";
import { PersonPicker } from "@/components/PersonPicker";
import { ConflictWarning } from "@/components/ConflictWarning";
import { StateBar } from "@/components/StateBar";
import { Button } from "@/components/ui/button";
import { fieldClass, Input } from "@/components/ui/input";
import { attempt, notSent } from "@/lib/attempt";
import { createEvents, updateEvents, type SaveEventResult } from "@/lib/actions/events";
import { eventTimesOnDay, type EventFields } from "@/lib/domain/events";
import { generateSeries, nthWeekdayOf, seriesEndLimit } from "@/lib/domain/series";
import { formatLocalDate, isLocalDate, weekdayName } from "@/lib/domain/time";
import type { EditScope, RecurrenceRule, VisibilityLevel } from "@/lib/domain/types";
import { canSeeEvent } from "@/lib/domain/visibility";
import type { EventFormOptions } from "@/lib/queries/event-form";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

export type EventFormValues = EventFields & { guestIds: string[] };

const levels: { value: VisibilityLevel; icon: LucideIcon }[] = [
  { value: "public", icon: Globe },
  { value: "members", icon: Users },
  { value: "team", icon: Lock },
  { value: "ministry", icon: Lock },
];

const rules: RecurrenceRule[] = ["none", "weekly", "biweekly", "monthly_nth_weekday"];

const select = fieldClass;
const field = "flex flex-col gap-1.5";
const labelText = "font-bold";
const hint = "text-sm text-soft";

/**
 * "Novo evento" and "Editar evento". Category fills the title (while it is
 * empty or another category's name) and, for a new event, the visibility.
 * Recurrence (new events) says how many events it creates and stops at 12
 * months. Convidados only at the private levels. Saving warns about location
 * conflicts first ("Guardar mesmo assim"); any change clears the warning. On
 * success the action goes to the calendar.
 */
export function EventForm({
  options,
  initial,
  backHref,
  meId,
  edit,
  meeting = false,
  decisionId = null,
}: {
  options: EventFormOptions;
  initial: EventFormValues;
  backHref: string;
  meId: string;
  /** "Reunião": the event opens with a pauta. */
  meeting?: boolean;
  /** The decision this event comes from. */
  decisionId?: string | null;
  /**
   * When editing: the event, and how many events "Este e os seguintes"
   * reaches (itself included). A fixed celebration keeps its date and
   * category (a Saturday without celebration is cancelled, never moved).
   */
  edit?: { eventId: string; followingCount: number; organizerId: string | null; fixed?: boolean; publicStart: string; state: "published" | "proposal" | "cancelled" };
}) {
  const id = useId();
  const [values, setValues] = useState(initial);
  const [rule, setRule] = useState<RecurrenceRule>("none");
  const [until, setUntil] = useState("");
  const [several, setSeveral] = useState(Boolean(initial.endDate && initial.endDate !== initial.date));
  const [publicStart, setPublicStart] = useState(edit?.publicStart ?? "");
  const [scope, setScope] = useState<EditScope>("this");
  const [result, setResult] = useState<SaveEventResult | null>(null);
  const [pending, startTransition] = useTransition();
  const [dirty, setDirty] = useState(false);

  const change = (patch: Partial<EventFormValues>) => {
    setValues((current) => ({ ...current, ...patch }));
    setResult(null);
    setDirty(true);
  };

  // Celebrações are never made here (the Saturdays come from the fixed
  // schedule, the extra ones from the Celebrações page); an event that
  // already is one keeps its category.
  const categories = options.categories.filter(
    (c) => !c.isWorship || c.id === initial.categoryId,
  );
  const category = options.categories.find((c) => c.id === values.categoryId);
  const chooseCategory = (categoryId: string) => {
    const next = options.categories.find((c) => c.id === categoryId);
    if (!next) return change({ categoryId });
    const titleIsDefault =
      values.title.trim() === "" || options.categories.some((c) => c.name === values.title.trim());
    change({
      categoryId,
      ...(titleIsDefault && { title: next.name }),
      ...(!edit && { visibility: next.defaultVisibility, visibilityMinistryId: null }),
    });
  };

  // Recurrence preview (new events only)
  const endDate = several && values.endDate && values.endDate > values.date ? values.endDate : null;
  const times = eventTimesOnDay(
    values.date,
    values.startTime,
    values.endTime,
    endDate ?? values.date,
  );
  const limit = times ? seriesEndLimit(times.startsAt) : null;
  const count =
    times && rule !== "none" && isLocalDate(until)
      ? generateSeries(times.startsAt, times.endsAt, rule, until).length
      : 1;
  const ruleLabel = (r: RecurrenceRule) => {
    if (r !== "monthly_nth_weekday") return t.eventForm.rules[r];
    if (!isLocalDate(values.date)) return t.eventForm.rules.monthlyGeneric;
    const { n, weekday } = nthWeekdayOf(values.date);
    return t.eventForm.rules.monthly(n, weekdayName(values.date), weekday >= 1 && weekday <= 5);
  };

  const isPrivate = values.visibility === "team" || values.visibility === "ministry";
  const audience = {
    visibility: values.visibility,
    ministryId: values.visibility === "ministry" ? values.visibilityMinistryId : null,
    organizerId: edit ? edit.organizerId : meId,
    assignedIds: [],
    guestIds: [],
  };

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const confirmConflicts = submitter?.getAttribute("value") === "confirm";
    const input = { ...values, endDate: endDate ?? values.date, confirmConflicts };
    startTransition(async () => {
      // Only returns when it didn't save: on success the action redirects.
      const answer = await attempt(
        () =>
          edit
            ? updateEvents({
                ...input,
                eventId: edit.eventId,
                scope,
                publicStart: category?.isWorship ? publicStart : null,
              })
            : createEvents({
                ...input,
                meeting,
                decisionId,
                rule,
                until: rule === "none" ? null : until || null,
              }),
        notSent,
      );
      if (answer) setResult(answer);
    });
  }

  const conflicts = result?.status === "conflicts" ? result.days : null;
  const saveLabel = edit
    ? t.eventForm.save
    : count > 1
      ? t.eventForm.createMany(count)
      : t.eventForm.create;
  const fixed = edit?.fixed === true;
  const dateLocked = fixed || (edit !== undefined && scope === "following");

  return (
    <form
      onSubmit={submit}
      className="flex max-w-5xl flex-col gap-7"
    >
      <StateBar
        state={edit?.state ?? "new"}
        title={
          !edit ? t.state.event.new : edit.state === "published" ? t.state.event.onAgenda : undefined
        }
        detail={
          !edit
            ? t.state.event.newHint
            : edit.state === "published"
              ? t.state.event.onAgendaEditing
              : edit.state === "proposal"
                ? t.state.event.proposalEditing
                : undefined
        }
        mode={t.state.modes.editing}
        save={
          pending ? "saving" : result ? "failed" : dirty ? "dirty" : edit ? "saved" : undefined
        }
      />
      {/* Desktop: two columns, what and when on the left, who sees it on the right. */}
      <div className="flex flex-col gap-7 lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-10">
        <div className="flex flex-col gap-5">
          <div className={field}>
            <label htmlFor={`${id}-category`} className={labelText}>
              {t.eventForm.category}
            </label>
            <select
              id={`${id}-category`}
              required
              disabled={fixed}
              value={values.categoryId}
              onChange={(e) => chooseCategory(e.target.value)}
              aria-describedby={category?.templateName && !edit ? `${id}-template` : undefined}
              className={select}
            >
              <option value="" disabled>
                {t.eventForm.chooseCategory}
              </option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            {category?.templateName && !edit && (
              <p id={`${id}-template`} className={hint}>
                {t.eventForm.templateHint(category.templateName)}
              </p>
            )}
          </div>

          <div className={field}>
            <label htmlFor={`${id}-title`} className={labelText}>
              {t.eventForm.title}
            </label>
            <Input
              id={`${id}-title`}
              required
              maxLength={120}
              value={values.title}
              onChange={(e) => change({ title: e.target.value })}
            />
          </div>

          <div className={field}>
            <label htmlFor={`${id}-location`} className={labelText}>
              {t.eventForm.location}
            </label>
            <select
              id={`${id}-location`}
              value={values.locationId ?? ""}
              onChange={(e) => change({ locationId: e.target.value || null })}
              className={select}
            >
              <option value="">{t.eventForm.noLocation}</option>
              {options.locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>

          {edit && edit.followingCount > 1 && (
            <fieldset className="flex flex-col gap-1.5">
              <legend className={cn(labelText, "mb-1.5")}>{t.eventForm.scope}</legend>
              {(["this", "following"] as const).map((value) => (
                <label key={value} className="flex min-h-11 items-center gap-3 text-base">
                  <input
                    type="radio"
                    name={`${id}-scope`}
                    value={value}
                    checked={scope === value}
                    onChange={() => {
                      setScope(value);
                      // A new date moves only this event.
                      if (value === "following") change({ date: initial.date });
                      else setResult(null);
                    }}
                    className="size-6 accent-primary"
                  />
                  {value === "this"
                    ? t.eventForm.scopeThis
                    : t.eventForm.scopeFollowing(edit.followingCount)}
                </label>
              ))}
            </fieldset>
          )}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className={cn(field, "col-span-2 sm:col-span-1")}>
              <label htmlFor={`${id}-date`} className={labelText}>
                {t.eventForm.date}
              </label>
              <Input
                id={`${id}-date`}
                type="date"
                required
                disabled={dateLocked}
                value={values.date}
                onChange={(e) => change({ date: e.target.value })}
                aria-describedby={dateLocked ? `${id}-date-locked` : undefined}
                className="tabular"
              />
            </div>
            <div className={field}>
              <label htmlFor={`${id}-start`} className={labelText}>
                {t.eventForm.start}
              </label>
              <Input
                id={`${id}-start`}
                type="time"
                required
                value={values.startTime}
                onChange={(e) => change({ startTime: e.target.value })}
                className="tabular"
              />
            </div>
            <div className={field}>
              <label htmlFor={`${id}-end`} className={labelText}>
                {t.eventForm.end}
              </label>
              <Input
                id={`${id}-end`}
                type="time"
                required
                value={values.endTime}
                onChange={(e) => change({ endTime: e.target.value })}
                className="tabular"
              />
            </div>
            {edit && category?.isWorship && (
              <div className={cn(field, "col-span-2 sm:col-span-3")}>
                <label htmlFor={`${id}-public`} className={labelText}>
                  {t.eventForm.publicStart}
                </label>
                <Input
                  id={`${id}-public`}
                  type="time"
                  required
                  value={publicStart}
                  onChange={(e) => {
                    setPublicStart(e.target.value);
                    setResult(null);
                    setDirty(true);
                  }}
                  aria-describedby={`${id}-public-hint`}
                  className="tabular sm:max-w-48"
                />
                <p id={`${id}-public-hint`} className={hint}>
                  {t.eventForm.publicStartHint}
                </p>
              </div>
            )}
            {several && (
              <div className={cn(field, "col-span-2 sm:col-span-1")}>
                <label htmlFor={`${id}-last`} className={labelText}>
                  {t.eventForm.lastDay}
                </label>
                <Input
                  id={`${id}-last`}
                  type="date"
                  required
                  min={values.date}
                  value={values.endDate ?? values.date}
                  onChange={(e) => change({ endDate: e.target.value })}
                />
              </div>
            )}
            {!fixed && (
              <label className="col-span-2 flex min-h-11 items-center gap-3 sm:col-span-3">
                <input
                  type="checkbox"
                  checked={several}
                  onChange={(e) => {
                    setSeveral(e.target.checked);
                    if (e.target.checked) setRule("none");
                    setResult(null);
                  }}
                  className="size-6 accent-primary"
                />
                {t.eventForm.severalDays}
              </label>
            )}
            {dateLocked && (
              <p id={`${id}-date-locked`} className={cn(hint, "col-span-2 sm:col-span-3")}>
                {fixed ? t.eventForm.fixedLocked : t.eventForm.dateLocked}
              </p>
            )}
          </div>

          {!edit && !several && (
            <Disclosure
              defaultOpen={rule !== "none"}
              className="rounded-md border border-line"
              triggerClassName="px-3 py-2"
              summary={
                <>
                  <Repeat aria-hidden className="size-4 shrink-0 text-soft" />
                  <span className={labelText}>{t.eventForm.recurrence}</span>
                  <span className="text-sm font-normal text-soft">
                    {ruleLabel(rule)}
                  </span>
                </>
              }
            >
              <div className="grid grid-cols-1 gap-3 px-3 pb-3 sm:grid-cols-2">
                <div className={field}>
                  <label htmlFor={`${id}-rule`} className={labelText}>
                    {t.eventForm.recurrence}
                  </label>
                  <select
                    id={`${id}-rule`}
                    value={rule}
                    onChange={(e) => {
                      setRule(e.target.value as RecurrenceRule);
                      setResult(null);
                    }}
                    className={select}
                  >
                    {rules.map((r) => (
                      <option key={r} value={r}>
                        {ruleLabel(r)}
                      </option>
                    ))}
                  </select>
                </div>
                {rule !== "none" && (
                  <div className={field}>
                    <label htmlFor={`${id}-until`} className={labelText}>
                      {t.eventForm.until}
                    </label>
                    <Input
                      id={`${id}-until`}
                      type="date"
                      required
                      min={isLocalDate(values.date) ? values.date : undefined}
                      max={limit ?? undefined}
                      value={until}
                      onChange={(e) => {
                        setUntil(e.target.value);
                        setResult(null);
                      }}
                      aria-describedby={`${id}-until-hint`}
                      className="tabular"
                    />
                    <p id={`${id}-until-hint`} className={hint} aria-live="polite">
                      {limit && t.eventForm.untilHint(formatLocalDate(limit))}{" "}
                      {isLocalDate(until) && t.eventForm.willCreate(count)}
                    </p>
                  </div>
                )}
              </div>
            </Disclosure>
          )}
        </div>

        <div className="flex flex-col gap-5">
          <fieldset
            className="flex flex-col gap-2"
            aria-describedby={isPrivate ? `${id}-private-hint` : undefined}
          >
            <legend className={cn(labelText, "mb-1.5")}>{t.eventForm.visibility}</legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              {levels.map(({ value, icon: Icon }) => (
                <label
                  key={value}
                  className={cn(
                    "flex min-h-11 cursor-pointer items-start gap-3 rounded-md border px-3 py-2.5",
                    values.visibility === value ? "border-primary bg-saturday" : "border-line",
                    "has-[input:focus-visible]:outline-3 has-[input:focus-visible]:outline-gold",
                  )}
                >
                  <input
                    type="radio"
                    name={`${id}-visibility`}
                    value={value}
                    checked={values.visibility === value}
                    onChange={() =>
                      change({
                        visibility: value,
                        ...(value !== "ministry" && { visibilityMinistryId: null }),
                      })
                    }
                    className="mt-0.5 size-6 shrink-0 accent-primary"
                  />
                  <span className="flex flex-col">
                    <span className="flex items-center gap-1.5 font-bold">
                      <Icon aria-hidden className="size-4 text-soft" />
                      {t.eventVisibility[value]}
                    </span>
                    <span className="text-sm text-soft">
                      {t.eventForm.visibilityHints[value]}
                    </span>
                  </span>
                </label>
              ))}
            </div>
            {values.visibility === "ministry" && (
              <div className={cn(field, "mt-1")}>
                <label htmlFor={`${id}-ministry`} className={labelText}>
                  {t.eventForm.ministry}
                </label>
                <select
                  id={`${id}-ministry`}
                  required
                  value={values.visibilityMinistryId ?? ""}
                  onChange={(e) => change({ visibilityMinistryId: e.target.value || null })}
                  className={select}
                >
                  <option value="" disabled>
                    {t.eventForm.chooseMinistry}
                  </option>
                  {options.ministries.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {isPrivate && (
              <p id={`${id}-private-hint`} className={hint}>
                {t.eventForm.privateHint}
              </p>
            )}
          </fieldset>

          {isPrivate && (
            <section aria-labelledby={`${id}-guests`} className="flex flex-col gap-1.5">
              <h2 id={`${id}-guests`} className={labelText}>
                {t.eventForm.guests}
              </h2>
              <p id={`${id}-guests-hint`} className={hint}>
                {t.eventForm.guestsHint}
              </p>
              <PersonPicker
                label={t.eventForm.guests}
                people={options.people}
                selectedIds={values.guestIds}
                onChange={(guestIds) => change({ guestIds })}
                meId={meId}
                note={(person) =>
                  canSeeEvent(person.viewer, audience) ? t.eventForm.alreadySees : null
                }
                describedBy={`${id}-guests-hint`}
              />
            </section>
          )}
        </div>
      </div>

      {conflicts && <ConflictWarning days={conflicts} />}

      {result?.status === "error" && (
        <p role="alert" className="flex items-start gap-1.5 text-sm text-danger">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {result.message}
        </p>
      )}

      <div className="flex flex-col gap-2 sm:flex-row-reverse sm:justify-start">
        <Button
          type="submit"
          value={conflicts ? "confirm" : "save"}
          disabled={pending}
          className="sm:min-w-40"
        >
          {pending ? t.eventForm.saving : conflicts ? t.eventForm.saveAnyway : saveLabel}
        </Button>
        <Button
          asChild
          variant="outline"
        >
          <Link href={backHref}>{t.eventForm.back}</Link>
        </Button>
      </div>
    </form>
  );
}
