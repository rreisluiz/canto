"use client";

import { useId, useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import {
  CircleAlert,
  Globe,
  Lock,
  Repeat,
  TriangleAlert,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Disclosure } from "@/components/Disclosure";
import { PersonPicker } from "@/components/PersonPicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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

const select =
  "min-h-11 w-full rounded-[8px] border border-hairline bg-paper px-3 text-[15px] text-ink focus-visible:outline-2 focus-visible:outline-brass disabled:text-stone";
const field = "flex flex-col gap-1.5";
const labelText = "text-sm leading-5 font-medium";
const hint = "text-sm leading-5 text-stone";

/**
 * "Novo evento" and "Editar evento". Category fills the title (while it is
 * empty or another category's name) and, for a new event, the visibility.
 * Recurrence (new events) says how many events it creates and stops at 12
 * months. Convidados only at the private levels. Saving warns about location
 * conflicts first ("Salvar mesmo assim"); any change clears the warning. On
 * success the action goes to the calendar.
 */
export function EventForm({
  options,
  initial,
  backHref,
  meId,
  edit,
}: {
  options: EventFormOptions;
  initial: EventFormValues;
  backHref: string;
  meId: string;
  /** When editing: the event, and how many events "Este e os seguintes" reaches (itself included). */
  edit?: { eventId: string; followingCount: number; organizerId: string | null };
}) {
  const id = useId();
  const [values, setValues] = useState(initial);
  const [rule, setRule] = useState<RecurrenceRule>("none");
  const [until, setUntil] = useState("");
  const [scope, setScope] = useState<EditScope>("this");
  const [result, setResult] = useState<SaveEventResult | null>(null);
  const [pending, startTransition] = useTransition();

  const change = (patch: Partial<EventFormValues>) => {
    setValues((current) => ({ ...current, ...patch }));
    setResult(null);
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
  const times = eventTimesOnDay(values.date, values.startTime, values.endTime);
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
    const input = { ...values, confirmConflicts };
    startTransition(async () => {
      // Only returns when it didn't save: on success the action redirects.
      const answer = edit
        ? await updateEvents({ ...input, eventId: edit.eventId, scope })
        : await createEvents({ ...input, rule, until: rule === "none" ? null : until || null });
      if (answer) setResult(answer);
    });
  }

  const conflicts = result?.status === "conflicts" ? result.days : null;
  const saveLabel = edit
    ? t.eventForm.save
    : count > 1
      ? t.eventForm.createMany(count)
      : t.eventForm.create;
  const dateLocked = edit !== undefined && scope === "following";

  return (
    <form
      onSubmit={submit}
      className="flex max-w-5xl flex-col gap-5 rounded-[12px] border border-hairline bg-paper p-4 lg:p-6"
    >
      {/* Desktop: two columns, what and when on the left, who sees it on the right. */}
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-10">
        <div className="flex flex-col gap-5">
          <div className={field}>
            <label htmlFor={`${id}-category`} className={labelText}>
              {t.eventForm.category}
            </label>
            <select
              id={`${id}-category`}
              required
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
              className="h-11 bg-paper text-[15px]"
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
                <label key={value} className="flex min-h-11 items-center gap-3 text-[15px]">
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
                    className="size-5 accent-[var(--ink)]"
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
                className="tabular h-11 bg-paper text-[15px]"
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
                className="tabular h-11 bg-paper text-[15px]"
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
                className="tabular h-11 bg-paper text-[15px]"
              />
            </div>
            {dateLocked && (
              <p id={`${id}-date-locked`} className={cn(hint, "col-span-2 sm:col-span-3")}>
                {t.eventForm.dateLocked}
              </p>
            )}
          </div>

          {!edit && (
            <Disclosure
              defaultOpen={rule !== "none"}
              className="rounded-[8px] border border-hairline"
              triggerClassName="px-3 py-2"
              summary={
                <>
                  <Repeat aria-hidden className="size-4 shrink-0 text-stone" />
                  <span className={labelText}>{t.eventForm.recurrence}</span>
                  <span className="text-sm leading-5 font-normal text-stone">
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
                      className="tabular h-11 bg-paper text-[15px]"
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
                    "flex min-h-11 cursor-pointer items-start gap-3 rounded-[8px] border px-3 py-2.5",
                    values.visibility === value ? "border-ink bg-paper-sunk" : "border-hairline",
                    "has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-brass",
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
                    className="mt-0.5 size-5 shrink-0 accent-[var(--ink)]"
                  />
                  <span className="flex flex-col">
                    <span className="flex items-center gap-1.5 text-[15px] font-medium">
                      <Icon aria-hidden className="size-4 text-stone" />
                      {t.eventVisibility[value]}
                    </span>
                    <span className="text-sm leading-5 text-stone">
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

      {conflicts && (
        <div role="alert" className="flex flex-col gap-2 rounded-[8px] bg-amber-tint px-3 py-2.5">
          <p className="flex items-center gap-2 text-sm font-semibold text-amber">
            <TriangleAlert aria-hidden className="size-4 shrink-0" />
            {t.eventForm.conflictTitle}
          </p>
          <p className="text-sm text-ink">{t.eventForm.conflictIntro}</p>
          <ul className="flex flex-col gap-1 text-sm text-ink">
            {conflicts.map((day) => (
              <li key={`${day.day}-${day.time}-${day.location}`}>
                <span className="font-medium first-letter:uppercase">{day.day}</span>,{" "}
                <span className="tabular">{day.time}</span> · {day.location}:{" "}
                {day.taken
                  .map((taken) => `${taken.title ?? t.calendar.reserved} (${taken.time})`)
                  .join(", ")}
              </li>
            ))}
          </ul>
        </div>
      )}

      {result?.status === "error" && (
        <p role="alert" className="flex items-start gap-1.5 text-sm text-wine">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {result.message}
        </p>
      )}

      <div className="flex flex-col gap-2 sm:flex-row-reverse sm:justify-start">
        <Button
          type="submit"
          value={conflicts ? "confirm" : "save"}
          disabled={pending}
          className="h-11 text-[15px] sm:min-w-40"
        >
          {pending ? t.eventForm.saving : conflicts ? t.eventForm.saveAnyway : saveLabel}
        </Button>
        <Button
          asChild
          variant="outline"
          className="h-11 border-hairline bg-paper text-[15px] shadow-none"
        >
          <Link href={backHref}>{t.eventForm.back}</Link>
        </Button>
      </div>
    </form>
  );
}
