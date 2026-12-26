"use client";

import { useId, useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { CalendarDays, CircleAlert, Globe, Lock, Users, X, type LucideIcon } from "lucide-react";
import { PersonChip } from "@/components/PersonName";
import { StateBar } from "@/components/StateBar";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { fieldClass, Input } from "@/components/ui/input";
import { attempt, notSent } from "@/lib/attempt";
import {
  saveAnnouncement,
  type SaveAnnouncementInput,
  type SaveAnnouncementResult,
} from "@/lib/actions/announcements";
import { announcementState, estimateReach, type AnnouncementTarget } from "@/lib/domain/announcements";
import { renderMarkdownLite } from "@/lib/domain/markdown";
import { matchesSearch } from "@/lib/domain/people";
import { atLocalDateTime, formatDateLong, formatTime, localDayKey } from "@/lib/domain/time";
import type { Audience } from "@/lib/domain/types";
import type { AnnouncementFormData, TargetOption } from "@/lib/queries/announcement-editor";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

const { form } = t.avisosEditor;
const audiences: { value: Audience; icon: LucideIcon }[] = [
  { value: "public", icon: Globe },
  { value: "members", icon: Users },
  { value: "targeted", icon: Lock },
];
const select = fieldClass;
const field = "flex flex-col gap-1.5";
const labelText = "font-bold";
const hint = "text-sm  text-soft";
const MAX_MATCHES = 8;

const key = (target: Pick<AnnouncementTarget, "kind" | "id">) => `${target.kind}:${target.id}`;

/**
 * "Novo aviso" / "Editar aviso" (Step 5.5): what it says (with a preview of
 * the markdown), for whom (Público · Membros · Direcionado, and for
 * Direcionado ministries and groups, event teams and people from one
 * search), "Quem vai ver", an optional event, when it is published, when it
 * expires, and Fixar. The one primary button says what happens: Publicar,
 * Agendar or Guardar. On success the action goes back to the list.
 */
export function AnnouncementForm({
  data,
  now,
  meId,
}: {
  data: AnnouncementFormData;
  now: Date;
  meId: string;
}) {
  const id = useId();
  const initial = data.initial;
  const published = initial !== null && initial.publishAt <= now;
  const [title, setTitle] = useState(initial?.title ?? "");
  const [body, setBody] = useState(initial?.body ?? "");
  const [audience, setAudience] = useState<Audience>(initial?.audience ?? "members");
  const [targets, setTargets] = useState<AnnouncementTarget[]>(initial?.targets ?? []);
  const [eventId, setEventId] = useState<string | null>(initial?.eventId ?? null);
  const [publishMode, setPublishMode] = useState<"now" | "keep" | "at">(
    initial ? (published ? "keep" : "at") : "now",
  );
  const [publishDate, setPublishDate] = useState(
    initial && !published ? localDayKey(initial.publishAt) : localDayKey(now),
  );
  const [publishTime, setPublishTime] = useState(
    initial && !published ? formatTime(initial.publishAt) : "08:00",
  );
  const linkedEnd = data.events.find((e) => e.id === initial?.eventId)?.endsAt.getTime();
  // An expiry equal to the linked event's end is the default: leave it empty.
  const customExpiry =
    initial?.expiresAt && initial.expiresAt.getTime() !== linkedEnd ? initial.expiresAt : null;
  const [expiresDate, setExpiresDate] = useState(customExpiry ? localDayKey(customExpiry) : "");
  const [expiresTime, setExpiresTime] = useState(customExpiry ? formatTime(customExpiry) : "");
  const [pinned, setPinned] = useState(initial?.pinned ?? false);
  const [sendEmail, setSendEmail] = useState(initial?.sendEmail ?? false);
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<SaveAnnouncementResult | null>(null);
  const [pending, startTransition] = useTransition();
  const [dirty, setDirty] = useState(false);
  const touched = () => {
    setResult(null);
    setDirty(true);
  };
  const state = initial ? announcementState(initial, now) : "new";

  const byKey = new Map(data.targets.map((option) => [key(option), option]));
  const chosen = targets.flatMap((target) => byKey.get(key(target)) ?? []);
  const reach = estimateReach(audience, targets, {
    members: data.members,
    ministries: new Map(
      data.targets.filter((o) => o.kind === "ministry").map((o) => [o.id, o.peopleIds]),
    ),
    events: new Map(data.targets.filter((o) => o.kind === "event").map((o) => [o.id, o.peopleIds])),
    withLogin: new Set(data.withLogin),
  });

  const chosenKeys = new Set(targets.map(key));
  const searching = query.trim() !== "";
  const matches = (kind: TargetOption["kind"]) =>
    data.targets
      .filter(
        (option) =>
          option.kind === kind &&
          !chosenKeys.has(key(option)) &&
          (searching
            ? matchesSearch(`${option.name} ${option.detail ?? ""}`, query)
            : kind === "ministry"),
      )
      .slice(0, searching ? MAX_MATCHES : 50);
  const groups = (["ministry", "event", "person"] as const)
    .map((kind) => ({ kind, options: matches(kind) }))
    .filter((group) => group.options.length > 0);
  const groupName = { ministry: form.groups.ministries, event: form.groups.events, person: form.groups.people };

  const scheduledAt = publishMode === "at" ? atLocalDateTime(publishDate, publishTime) : null;
  const submitLabel = initial
    ? form.submitSave
    : scheduledAt && scheduledAt > now
      ? form.submitSchedule
      : form.submitPublish;
  const preview = body.trim() === "" ? "" : renderMarkdownLite(body);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input: SaveAnnouncementInput = {
      id: initial?.id ?? null,
      title,
      body,
      audience,
      targets,
      eventId,
      publish:
        publishMode === "at"
          ? { mode: "at", date: publishDate, time: publishTime }
          : { mode: publishMode },
      expires: expiresDate ? { date: expiresDate, time: expiresTime || "23:59" } : null,
      pinned,
      sendEmail: sendEmail && audience !== "public",
    };
    startTransition(async () => {
      // Only returns when it didn't save: on success the action redirects.
      const answer = await attempt(() => saveAnnouncement(input), notSent);
      if (answer) setResult(answer);
    });
  }

  return (
    <form
      onSubmit={submit}
      className="flex max-w-6xl flex-col gap-7"
    >
      <StateBar
        state={state === "expired" ? "hidden" : state}
        detail={
          state === "scheduled" && initial
            ? t.state.notice.scheduled(`${formatDateLong(initial.publishAt)}, ${formatTime(initial.publishAt)}`)
            : t.state.notice[state === "scheduled" ? "new" : state]
        }
        mode={t.state.modes.editing}
        save={
          pending
            ? "saving"
            : result?.status === "error"
              ? "failed"
              : dirty
                ? "dirty"
                : initial
                  ? "saved"
                  : undefined
        }
      />
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-10">
        {/* What it says */}
        <div className="flex flex-col gap-5">
          <div className={field}>
            <label htmlFor={`${id}-title`} className={labelText}>
              {form.title}
            </label>
            <Input
              id={`${id}-title`}
              required
              maxLength={120}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                touched();
              }}
              
            />
          </div>
          <div className={field}>
            <label htmlFor={`${id}-body`} className={labelText}>
              {form.body}
            </label>
            <textarea
              id={`${id}-body`}
              rows={7}
              maxLength={2000}
              value={body}
              onChange={(e) => {
                setBody(e.target.value);
                touched();
              }}
              aria-describedby={`${id}-body-hint`}
              className={fieldClass}
            />
            <p id={`${id}-body-hint`} className={hint}>
              {form.bodyHint}
            </p>
          </div>
          <section aria-labelledby={`${id}-preview`} className="flex flex-col gap-1.5">
            <h2 id={`${id}-preview`} className={labelText}>
              {form.preview}
            </h2>
            <div className="rounded-md bg-sunken px-3 py-3">
              <p className="text-base font-semibold">{title.trim() || "—"}</p>
              {preview ? (
                <div
                  className="markdown-lite mt-1 text-sm"
                  // Safe: renderMarkdownLite escapes everything typed.
                  dangerouslySetInnerHTML={{ __html: preview }}
                />
              ) : (
                <p className="mt-1 text-sm text-soft">{form.previewEmpty}</p>
              )}
            </div>
          </section>
        </div>

        {/* For whom and when */}
        <div className="flex flex-col gap-5">
          <fieldset className="flex flex-col gap-2">
            <legend className={cn(labelText, "mb-1.5")}>{form.audience}</legend>
            <div className="grid grid-cols-1 gap-2">
              {audiences.map(({ value, icon: Icon }) => (
                <label
                  key={value}
                  className={cn(
                    "flex min-h-11 cursor-pointer items-start gap-3 rounded-md border-[1.5px] px-4 py-3",
                    audience === value ? "border-primary bg-note" : "border-input bg-surface",
                    "has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-gold",
                  )}
                >
                  <input
                    type="radio"
                    name={`${id}-audience`}
                    value={value}
                    checked={audience === value}
                    onChange={() => {
                      setAudience(value);
                      touched();
                    }}
                    className="mt-0.5 size-6 shrink-0 accent-primary"
                  />
                  <span className="flex flex-col">
                    <span className="flex items-center gap-1.5 text-base font-medium">
                      <Icon aria-hidden className="size-4 text-soft" />
                      {t.announcements.audiences[value]}
                    </span>
                    <span className="text-sm text-soft">
                      {t.announcements.audienceHints[value]}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          {audience === "targeted" && (
            <section
              aria-labelledby={`${id}-targets`}
              className="flex animate-fade-down flex-col gap-2"
            >
              <h2 id={`${id}-targets`} className={labelText}>
                {form.targets}
              </h2>
              <p id={`${id}-targets-hint`} className={hint}>
                {form.targetsHint}
              </p>
              {chosen.length > 0 ? (
                <ul className="flex flex-wrap gap-2">
                  {chosen.map((option) => {
                    const remove = (
                      // The icon is 16 px; ::after grows the touch area to 44 px.
                      <button
                        type="button"
                        aria-label={form.removeTarget(option.name)}
                        onClick={() => {
                          setTargets(targets.filter((x) => key(x) !== key(option)));
                          touched();
                        }}
                        className="relative inline-flex text-soft after:absolute after:-inset-3.5 hover:text-ink focus-visible:outline-3 focus-visible:outline-gold"
                      >
                        <X aria-hidden className="size-4" />
                      </button>
                    );
                    return (
                      <li key={key(option)} className="inline-flex max-w-full items-center">
                        {option.kind === "person" ? (
                          <PersonChip
                            name={option.name}
                            photoPath={option.photoPath}
                            isMe={option.id === meId}
                            after={remove}
                          />
                        ) : (
                          <TargetChip option={option} after={remove} />
                        )}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-sm text-soft">{form.noTargets}</p>
              )}
              <Command
                label={form.targets}
                shouldFilter={false}
                className="h-auto rounded-md border border-line bg-surface has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-gold"
              >
                <CommandInput
                  value={query}
                  onValueChange={setQuery}
                  placeholder={form.searchTargets}
                  aria-describedby={`${id}-targets-hint`}
                  className="h-11 text-base"
                />
                <CommandList className="max-h-72">
                  {searching && (
                    <CommandEmpty className="px-3 py-3 text-sm text-soft">{form.noMatch}</CommandEmpty>
                  )}
                  {groups.map((group) => (
                    <CommandGroup key={group.kind} heading={groupName[group.kind]}>
                      {group.options.map((option) => (
                        <CommandItem
                          key={key(option)}
                          value={key(option)}
                          onSelect={() => {
                            setTargets([...targets, { kind: option.kind, id: option.id }]);
                            setQuery("");
                            touched();
                          }}
                          className="flex min-h-11 items-center gap-2 px-3 text-base"
                        >
                          {option.kind === "person" ? (
                            <PersonChip
                              name={option.name}
                              photoPath={option.photoPath}
                              isMe={option.id === meId}
                            />
                          ) : (
                            <TargetChip option={option} />
                          )}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  ))}
                </CommandList>
              </Command>
            </section>
          )}

          <p className="flex flex-col text-sm" aria-live="polite">
            <span className="font-medium">{reach}</span>
            {audience !== "public" && <span className="text-soft">{t.announcements.reach.hint}</span>}
          </p>

          <div className={field}>
            <label htmlFor={`${id}-event`} className={labelText}>
              {form.event}
            </label>
            <select
              id={`${id}-event`}
              value={eventId ?? ""}
              onChange={(e) => {
                setEventId(e.target.value || null);
                touched();
              }}
              aria-describedby={`${id}-event-hint`}
              className={select}
            >
              <option value="">{form.noEvent}</option>
              {data.events.map((event) => (
                <option key={event.id} value={event.id}>
                  {event.title}, {formatDateLong(event.startsAt)}
                </option>
              ))}
            </select>
            <p id={`${id}-event-hint`} className={hint}>
              {form.eventHint}
            </p>
          </div>

          <fieldset className="flex flex-col gap-1.5">
            <legend className={cn(labelText, "mb-1.5")}>{form.publish}</legend>
            {(published ? (["keep", "at"] as const) : (["now", "at"] as const)).map((mode) => (
              <label key={mode} className="flex min-h-11 items-center gap-3 text-base">
                <input
                  type="radio"
                  name={`${id}-publish`}
                  value={mode}
                  checked={publishMode === mode}
                  onChange={() => {
                    setPublishMode(mode);
                    touched();
                  }}
                  className="size-6 accent-primary"
                />
                {mode === "keep" && initial
                  ? form.keepPublished(`${formatDateLong(initial.publishAt)}, ${formatTime(initial.publishAt)}`)
                  : mode === "now"
                    ? form.publishNow
                    : form.publishLater}
              </label>
            ))}
            {publishMode === "at" && (
              <div className="grid animate-fade-down grid-cols-2 gap-3 pl-8">
                <div className={field}>
                  <label htmlFor={`${id}-publish-date`} className={labelText}>
                    {form.date}
                  </label>
                  <Input
                    id={`${id}-publish-date`}
                    type="date"
                    required
                    value={publishDate}
                    onChange={(e) => {
                      setPublishDate(e.target.value);
                      touched();
                    }}
                    className="tabular"
                  />
                </div>
                <div className={field}>
                  <label htmlFor={`${id}-publish-time`} className={labelText}>
                    {form.time}
                  </label>
                  <Input
                    id={`${id}-publish-time`}
                    type="time"
                    required
                    value={publishTime}
                    onChange={(e) => {
                      setPublishTime(e.target.value);
                      touched();
                    }}
                    className="tabular"
                  />
                </div>
              </div>
            )}
          </fieldset>

          <fieldset className="flex flex-col gap-1.5" aria-describedby={`${id}-expires-hint`}>
            <legend className={cn(labelText, "mb-1.5")}>
              {form.expires} <span className="font-normal text-soft">({form.optional})</span>
            </legend>
            <div className="grid grid-cols-2 gap-3">
              <div className={field}>
                <label htmlFor={`${id}-expires-date`} className="sr-only">
                  {form.date}
                </label>
                <Input
                  id={`${id}-expires-date`}
                  type="date"
                  value={expiresDate}
                  onChange={(e) => {
                    setExpiresDate(e.target.value);
                    touched();
                  }}
                  className="tabular"
                />
              </div>
              <div className={field}>
                <label htmlFor={`${id}-expires-time`} className="sr-only">
                  {form.time}
                </label>
                <Input
                  id={`${id}-expires-time`}
                  type="time"
                  value={expiresTime}
                  onChange={(e) => {
                    setExpiresTime(e.target.value);
                    touched();
                  }}
                  className="tabular"
                />
              </div>
            </div>
            <p id={`${id}-expires-hint`} className={hint}>
              {eventId ? form.expiresHintEvent : form.expiresHint}
            </p>
          </fieldset>

          <label className="flex min-h-11 items-start gap-3 text-base">
            <input
              type="checkbox"
              checked={pinned}
              onChange={(e) => {
                setPinned(e.target.checked);
                touched();
              }}
              className="mt-0.5 size-6 shrink-0 accent-primary"
            />
            <span className="flex flex-col">
              <span className="font-medium">{form.pinned}</span>
              <span className="text-sm text-soft">{form.pinnedHint}</span>
            </span>
          </label>

          {/* Público has no address list: email is for Membros and Direcionado. */}
          {audience !== "public" &&
            (initial?.emailedAt ? (
              <p className="text-sm text-soft">
                {form.emailed(`${formatDateLong(initial.emailedAt)}, ${formatTime(initial.emailedAt)}`)}
              </p>
            ) : (
              <label className="flex min-h-11 animate-fade-down items-start gap-3 text-base">
                <input
                  type="checkbox"
                  checked={sendEmail}
                  onChange={(e) => {
                    setSendEmail(e.target.checked);
                    touched();
                  }}
                  className="mt-0.5 size-6 shrink-0 accent-primary"
                />
                <span className="flex flex-col">
                  <span className="font-medium">{form.sendEmail}</span>
                  <span className="text-sm text-soft">{form.sendEmailHint}</span>
                </span>
              </label>
            ))}
        </div>
      </div>

      {result?.status === "error" && (
        <p role="alert" className="flex items-start gap-1.5 text-sm text-danger">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {result.message}
        </p>
      )}

      <div className="flex flex-col gap-2 sm:flex-row-reverse sm:justify-start">
        <Button type="submit" disabled={pending} className="sm:min-w-40">
          {pending ? form.saving : submitLabel}
        </Button>
        <Button
          asChild
          variant="outline"
        >
          <Link href="/gestao/comunicacao?ver=avisos">{form.back}</Link>
        </Button>
      </div>
    </form>
  );
}

/** A ministry, group or event team as a rounded label (people use `PersonChip`). */
function TargetChip({ option, after }: { option: TargetOption; after?: React.ReactNode }) {
  const Icon = option.kind === "event" ? CalendarDays : Users;
  return (
    <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-line bg-surface py-0.5 pr-2.5 pl-2 align-middle text-sm text-ink">
      <Icon aria-hidden className="size-4 shrink-0 text-soft" />
      <span className="min-w-0 truncate">
        {option.kind === "event" ? t.announcements.eventTeam(option.name, option.detail ?? "") : option.name}
      </span>
      {option.kind === "ministry" && option.detail && (
        <span className="text-xs text-soft">({option.detail})</span>
      )}
      {after}
    </span>
  );
}
