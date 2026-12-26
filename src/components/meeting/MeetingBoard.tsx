"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Lock,
  Pencil,
  Plus,
  Send,
  Trash2,
  CalendarDays,
} from "lucide-react";
import { CopyWhatsAppButton } from "@/components/CopyWhatsAppButton";
import { DragList, moved } from "@/components/DragList";
import { Empty, ErrorText, Field, Mark, Notice, SectionTitle } from "@/components/kit";
import { PersonAvatar } from "@/components/PersonName";
import { PersonPicker } from "@/components/PersonPicker";
import { PrintButton } from "@/components/PrintButton";
import { RowMenu } from "@/components/RowMenu";
import { Sheet } from "@/components/Sheet";
import { StateBar } from "@/components/StateBar";
import { ActionButton, useAction } from "@/components/useAction";
import { Button } from "@/components/ui/button";
import { fieldClass, Input } from "@/components/ui/input";
import {
  addAddendum,
  addTopic,
  closeMinutes,
  deleteDecision,
  deleteTopic,
  orderTopics,
  saveDecision,
  setGuests,
  setMeeting,
  setParticipants,
  setTopic,
  startMinutes,
} from "@/lib/actions/meeting";
import { decisionMeta } from "@/lib/domain/meetings";
import { formatDayMonth, formatTime } from "@/lib/domain/time";
import { cn } from "@/lib/utils";
import type { PickerPerson } from "@/lib/queries/event-form";
import type { Meeting, MeetingDecisionRow, MeetingPerson, MeetingTopic } from "@/lib/queries/meeting";
import { t } from "@/i18n/pt-BR";

const copy = t.meeting;

export type MeetingBoardProps = {
  meeting: Meeting;
  /** Everyone, for the pickers; empty for who can't change people. */
  people: PickerPerson[];
  guests: MeetingPerson[];
  /** Private events have Convidados; the others are open to who sees them. */
  isPrivate: boolean;
  canEdit: boolean;
  meId: string;
  invite: string;
  minutesText: string;
};

/** The meeting's working area: before it the pauta, during it the ata, then the closed text. */
export function MeetingBoard(props: MeetingBoardProps) {
  const { meeting } = props;
  if (meeting.closedAt && meeting.minutes) return <ClosedMinutes {...props} />;
  const writing = meeting.startedAt !== null && meeting.minutes !== null;
  return (
    <div className="grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <StateBar
        className="lg:col-span-2"
        state={meeting.startedAt ? "open" : "new"}
        title={meeting.startedAt ? t.state.meeting.open : t.state.meeting.agenda}
        detail={meeting.startedAt ? t.state.meeting.openHint : t.state.meeting.agendaHint}
        mode={
          writing
            ? meeting.writesMinutes
              ? t.state.meeting.writing
              : t.state.modes.reading
            : undefined
        }
      />
      <div className="flex min-w-0 flex-col gap-10">
        <Topics {...props} writing={writing && meeting.writesMinutes} />
        {writing && <Notes {...props} />}
        {meeting.startedAt && !meeting.minutes && (
          <Notice tone="papyrus">{copy.noAccess}</Notice>
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-10">
        {writing ? <Decisions {...props} /> : <Before {...props} />}
        {writing && (
          <PeoplePart
            title={copy.participants}
            addLabel={copy.include}
            list={meeting.minutes?.participants ?? []}
            people={meeting.writesMinutes ? props.people : []}
            meId={props.meId}
            save={(ids) => setParticipants(meeting.eventId, ids)}
          />
        )}
      </div>
      {writing && meeting.writesMinutes && (
        <div className="flex flex-wrap items-center justify-between gap-4 border-t-2 border-primary pt-5 lg:col-span-2">
          <div className="max-w-[60ch]">
            <p>{copy.closeHint}</p>
            <p className="text-sm text-soft">{copy.whoReads}</p>
          </div>
          <CloseButton eventId={meeting.eventId} />
        </div>
      )}
    </div>
  );
}

/** Closing can't be undone, so it asks once. */
function CloseButton({ eventId }: { eventId: string }) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <Button type="button" onClick={() => setAsking(true)}>
        {copy.close}
      </Button>
      <Sheet open={asking} onClose={() => setAsking(false)} title={copy.closeTitle} side="ask">
        <p className="mb-5">{copy.closeHint}</p>
        <div className="flex flex-wrap gap-3">
          <ActionButton action={() => closeMinutes(eventId)} done={() => setAsking(false)}>
            {copy.close}
          </ActionButton>
          <Button type="button" variant="outline" onClick={() => setAsking(false)}>
            {copy.keepWriting}
          </Button>
        </div>
      </Sheet>
    </>
  );
}

function Topics({ meeting, writing }: MeetingBoardProps & { writing: boolean }) {
  const id = useId();
  const [title, setTitle] = useState("");
  const [editing, setEditing] = useState<MeetingTopic | null>(null);
  const { pending, error, run } = useAction();
  const { topics } = meeting;
  const all = meeting.writesMinutes;
  const move = (topicId: string, to: number) =>
    run(() => orderTopics(moved(topics.map((topic) => topic.id), topicId, to)));
  const row = (topic: MeetingTopic, handle: React.ReactNode, index: number) => {
    const mine = all || topic.mine;
    return (
      <div className="flex items-center gap-2 py-1.5">
        {all && handle}
        {writing && (
          <input
            type="checkbox"
            aria-label={copy.talked(topic.title)}
            checked={topic.done}
            onChange={(e) => run(() => setTopic(topic.id, { done: e.target.checked }))}
            className="size-6 shrink-0 accent-primary"
          />
        )}
        <span className="min-w-0 flex-1 px-1">
          <span className={cn("block", writing && topic.done && "text-soft")}>{topic.title}</span>
          {!writing && topic.by && <span className="block text-sm text-soft">{topic.by}</span>}
        </span>
        {mine && (
          <RowMenu
            of={topic.title}
            actions={[
              { label: copy.edit, icon: Pencil, onSelect: () => setEditing(topic) },
              all && {
                label: t.kit.moveUp,
                icon: ArrowUp,
                disabled: index === 0,
                onSelect: () => move(topic.id, index - 1),
              },
              all && {
                label: t.kit.moveDown,
                icon: ArrowDown,
                disabled: index === topics.length - 1,
                onSelect: () => move(topic.id, index + 1),
              },
              {
                label: copy.remove,
                icon: Trash2,
                danger: true,
                onSelect: () => run(() => deleteTopic(topic.id)),
              },
            ]}
          />
        )}
      </div>
    );
  };
  return (
    <section aria-labelledby={`${id}-title`}>
      <SectionTitle id={`${id}-title`}>{copy.topics}</SectionTitle>
      {!writing && <p className="mb-3 text-soft">{copy.topicsHint}</p>}
      <DragList
        items={topics}
        nameOf={(topic) => topic.title}
        onMove={move}
        render={row}
        className="mt-3"
        rowClassName="border-t border-line"
      />
      <form
        className="mt-5 flex flex-col items-start gap-3 border-t border-line pt-5"
        onSubmit={(event) => {
          event.preventDefault();
          run(
            () => addTopic(meeting.eventId, title, topics.length),
            () => setTitle(""),
          );
        }}
      >
        <Field label={copy.newTopic} htmlFor={`${id}-new`} className="w-full">
          <Input
            id={`${id}-new`}
            maxLength={200}
            placeholder={copy.newTopicHint}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </Field>
        {error && <ErrorText>{error}</ErrorText>}
        <Button type="submit" variant="outline" disabled={pending || !title.trim()}>
          <Plus aria-hidden />
          {copy.addTopic}
        </Button>
      </form>
      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={copy.topic} side="ask">
        {editing && <TopicForm topic={editing} done={() => setEditing(null)} />}
      </Sheet>
    </section>
  );
}

function TopicForm({ topic, done }: { topic: MeetingTopic; done: () => void }) {
  const [title, setTitle] = useState(topic.title);
  const { pending, error, run } = useAction();
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        run(() => setTopic(topic.id, { title }), done);
      }}
    >
      <Input
        aria-label={copy.topic}
        required
        maxLength={200}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      {error && <ErrorText>{error}</ErrorText>}
      <Button type="submit" disabled={pending}>
        {t.kit.save}
      </Button>
    </form>
  );
}

/** Before the meeting: who is called, who writes, and "Começar a ata". */
function Before({ meeting, people, guests, isPrivate, canEdit, meId, invite }: MeetingBoardProps) {
  const id = useId();
  const { pending, error, run } = useAction();
  return (
    <>
      <div className="flex flex-wrap gap-3">
        <a
          href={`https://wa.me/?text=${encodeURIComponent(invite)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-12 items-center gap-2 rounded-md border-[1.5px] border-primary px-4 font-bold text-primary hover:bg-primary/8"
        >
          <Send aria-hidden className="size-5" />
          {copy.sendInvite}
          <span className="sr-only"> {t.common.opensInNewTab}</span>
        </a>
        {meeting.writesMinutes && !meeting.startedAt && (
          <ActionButton action={() => startMinutes(meeting.eventId)}>{copy.start}</ActionButton>
        )}
      </div>
      {isPrivate && (
        <PeoplePart
          title={t.eventForm.guests}
          addLabel={copy.invite}
          list={guests}
          people={canEdit ? people : []}
          meId={meId}
          save={(ids) => setGuests(meeting.eventId, ids)}
        />
      )}
      {meeting.writesMinutes && people.length > 0 ? (
        <Field label={copy.secretary} htmlFor={`${id}-secretary`} hint={copy.secretaryHint}>
          <select
            id={`${id}-secretary`}
            disabled={pending}
            value={meeting.secretaryId ?? ""}
            onChange={(e) =>
              run(() => setMeeting(meeting.eventId, { secretaryId: e.target.value || null }))
            }
            className={fieldClass}
          >
            <option value="">{copy.nobodyYet}</option>
            {people
              .filter((person) => person.hasLogin || person.id === meeting.secretaryId)
              .map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name}
                </option>
              ))}
          </select>
          {error && <ErrorText>{error}</ErrorText>}
        </Field>
      ) : (
        meeting.secretary && (
          <p>
            <strong className="font-bold">{copy.secretary}:</strong> {meeting.secretary}
          </p>
        )
      )}
    </>
  );
}

function PeoplePart({
  title,
  addLabel,
  list,
  people,
  meId,
  save,
}: {
  title: string;
  addLabel: string;
  list: MeetingPerson[];
  people: PickerPerson[];
  meId: string;
  save: (ids: string[]) => Promise<string | null>;
}) {
  const [open, setOpen] = useState(false);
  const [ids, setIds] = useState<string[]>([]);
  const { pending, error, run } = useAction();
  return (
    <section>
      <SectionTitle className="mb-3">{title}</SectionTitle>
      <ul className="flex flex-wrap items-center gap-x-5 gap-y-3">
        {list.map((person) => (
          <li key={person.id} className="flex items-center gap-2">
            <PersonAvatar name={person.name} photoPath={person.photoPath} size="md" />
            {person.name}
          </li>
        ))}
        {people.length > 0 && (
          <li>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setIds(list.map((person) => person.id));
                setOpen(true);
              }}
            >
              <Plus aria-hidden />
              {addLabel}
            </Button>
          </li>
        )}
      </ul>
      {list.length === 0 && people.length === 0 && <Empty>{copy.nobodyYet}</Empty>}
      <Sheet open={open} onClose={() => setOpen(false)} title={title}>
        <div className="flex flex-col gap-5">
          <PersonPicker
            label={title}
            people={people}
            selectedIds={ids}
            onChange={setIds}
            meId={meId}
          />
          {error && <ErrorText>{error}</ErrorText>}
          <Button
            type="button"
            disabled={pending}
            onClick={() => run(() => save(ids), () => setOpen(false))}
          >
            {pending ? t.kit.saving : t.kit.save}
          </Button>
        </div>
      </Sheet>
    </section>
  );
}

/** Anotações: saves by itself a moment after the last key. */
function Notes({ meeting }: MeetingBoardProps) {
  const id = useId();
  const minutes = meeting.minutes;
  const [body, setBody] = useState(minutes?.body ?? "");
  const saved = useRef(minutes?.body ?? "");
  const [state, setState] = useState<"saved" | "saving" | "error">("saved");
  const { eventId, writesMinutes } = meeting;
  useEffect(() => {
    if (!writesMinutes || body === saved.current) return;
    const timer = setTimeout(async () => {
      setState("saving");
      const answer = await setMeeting(eventId, { body }).catch(() => t.kit.failed);
      if (answer === null) saved.current = body;
      setState(answer === null ? "saved" : "error");
    }, 1200);
    return () => clearTimeout(timer);
  }, [body, eventId, writesMinutes]);
  if (!minutes) return null;
  return (
    <section>
      <SectionTitle
        id={`${id}-title`}
        className="mb-3"
        aside={
          <span role="status">
            {state === "error" ? (
              <Mark tone="danger">{t.kit.failed}</Mark>
            ) : (
              <Mark tone="gold" icon={Pencil}>
                {state === "saving"
                  ? t.kit.saving
                  : copy.savedBy(
                      minutes.updatedBy ?? meeting.secretary ?? "",
                      formatTime(minutes.updatedAt),
                    )}
              </Mark>
            )}
          </span>
        }
      >
        {copy.notes}
      </SectionTitle>
      {writesMinutes ? (
        <textarea
          aria-labelledby={`${id}-title`}
          rows={9}
          maxLength={20000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          className={cn(fieldClass, "leading-relaxed")}
        />
      ) : minutes.body ? (
        <p className="whitespace-pre-line">{minutes.body}</p>
      ) : (
        <Empty>{copy.nothingWritten}</Empty>
      )}
    </section>
  );
}

function DecisionText({ decision }: { decision: MeetingDecisionRow }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block font-bold">{decision.body}</span>
      {decisionMeta(decision) && (
        <span className="block text-sm text-soft">{decisionMeta(decision)}</span>
      )}
      {decision.became && (
        <span className="mt-0.5 flex items-center gap-1.5 text-xs font-bold">
          {decision.became === "event" ? (
            <CalendarDays aria-hidden className="size-4" />
          ) : (
            <Lock aria-hidden className="size-4" />
          )}
          {copy.became[decision.became]}
        </span>
      )}
    </span>
  );
}

function Decisions({ meeting, people }: MeetingBoardProps) {
  const [editing, setEditing] = useState<MeetingDecisionRow | "new" | null>(null);
  const { error, run } = useAction();
  const list = meeting.minutes?.decisions ?? [];
  return (
    <section>
      <SectionTitle line>{copy.decisions}</SectionTitle>
      <ul>
        {list.map((decision) => (
          <li key={decision.id} className="flex items-start gap-3 border-b border-line py-3">
            <Check aria-hidden className="mt-1 size-5 shrink-0 text-primary" />
            <DecisionText decision={decision} />
            {meeting.writesMinutes && (
              <RowMenu
                of={decision.body}
                actions={[
                  { label: copy.edit, icon: Pencil, onSelect: () => setEditing(decision) },
                  {
                    label: copy.remove,
                    icon: Trash2,
                    danger: true,
                    onSelect: () => run(() => deleteDecision(decision.id)),
                  },
                ]}
              />
            )}
          </li>
        ))}
      </ul>
      {list.length === 0 && <p className="py-3 text-soft">{copy.noDecisions}</p>}
      {error && <ErrorText>{error}</ErrorText>}
      {meeting.writesMinutes && (
        <Button type="button" variant="outline" className="mt-4" onClick={() => setEditing("new")}>
          <Plus aria-hidden />
          {copy.addDecision}
        </Button>
      )}
      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={copy.decision}>
        {editing && (
          <DecisionForm
            eventId={meeting.eventId}
            decision={editing === "new" ? null : editing}
            position={list.length}
            people={people}
            done={() => setEditing(null)}
          />
        )}
      </Sheet>
    </section>
  );
}

function DecisionForm({
  eventId,
  decision,
  position,
  people,
  done,
}: {
  eventId: string;
  decision: MeetingDecisionRow | null;
  position: number;
  people: PickerPerson[];
  done: () => void;
}) {
  const id = useId();
  const [body, setBody] = useState(decision?.body ?? "");
  const [responsibleId, setResponsible] = useState(decision?.responsibleId ?? "");
  const [dueOn, setDue] = useState(decision?.dueOn ?? "");
  const { pending, error, run } = useAction();
  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        run(
          () =>
            saveDecision(
              eventId,
              {
                id: decision?.id ?? null,
                body,
                responsibleId: responsibleId || null,
                dueOn: dueOn || null,
              },
              position,
            ),
          done,
        );
      }}
    >
      <Field label={copy.whatDecided} htmlFor={`${id}-body`}>
        <textarea
          id={`${id}-body`}
          required
          rows={3}
          maxLength={500}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          className={fieldClass}
        />
      </Field>
      <Field label={copy.responsible} htmlFor={`${id}-who`} optional>
        <select
          id={`${id}-who`}
          value={responsibleId}
          onChange={(e) => setResponsible(e.target.value)}
          className={fieldClass}
        >
          <option value="">{copy.everyone}</option>
          {people.map((person) => (
            <option key={person.id} value={person.id}>
              {person.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label={copy.due} htmlFor={`${id}-due`} optional>
        <Input id={`${id}-due`} type="date" value={dueOn} onChange={(e) => setDue(e.target.value)} />
      </Field>
      {error && <ErrorText>{error}</ErrorText>}
      <Button type="submit" disabled={pending}>
        {pending ? t.kit.saving : t.kit.save}
      </Button>
    </form>
  );
}

/** The closed ata: read, copied and printed; only adendos are added. */
function ClosedMinutes({ meeting, minutesText }: MeetingBoardProps) {
  const [adding, setAdding] = useState(false);
  const { pending, run, error } = useAction();
  const minutes = meeting.minutes;
  if (!minutes || !meeting.closedAt) return null;
  return (
    <div className="max-w-[920px]">
      <StateBar
        className="mb-5"
        state="closed"
        title={t.state.meeting.closed}
        detail={t.state.meeting.closedHint}
      />
      <div className="no-print mb-5 flex flex-wrap gap-3">
        <CopyWhatsAppButton text={minutesText} label={copy.copy} />
        <PrintButton label={copy.print} />
      </div>
      <article className="flex flex-col gap-8 rounded-lg bg-papyrus px-5 py-6 sm:px-8 sm:py-8 [&_hr]:border-ink/20 [&_li]:border-ink/20">
        <Mark tone="soft" icon={Lock} className="text-ink">
          {copy.closedBy(
            minutes.closedBy ?? "",
            formatDayMonth(meeting.closedAt),
            formatTime(meeting.closedAt),
          )}
        </Mark>
        {minutes.decisions.length > 0 && (
          <section>
            <SectionTitle className="mb-2">{copy.decisions}</SectionTitle>
            <ul>
              {minutes.decisions.map((decision) => (
                <li key={decision.id} className="flex items-start gap-3 border-t py-3">
                  <Check aria-hidden className="mt-1 size-5 shrink-0 text-primary" />
                  <DecisionText decision={decision} />
                </li>
              ))}
            </ul>
          </section>
        )}
        {meeting.topics.length > 0 && (
          <section>
            <SectionTitle className="mb-2">{copy.topics}</SectionTitle>
            <ol className="flex list-decimal flex-col gap-1.5 pl-6">
              {meeting.topics.map((topic) => (
                <li key={topic.id}>{topic.title}</li>
              ))}
            </ol>
          </section>
        )}
        {minutes.body && (
          <section>
            <SectionTitle className="mb-2">{copy.notes}</SectionTitle>
            <p className="whitespace-pre-line">{minutes.body}</p>
          </section>
        )}
        {minutes.participants.length > 0 && (
          <section>
            <SectionTitle className="mb-2">{copy.present}</SectionTitle>
            <p>{minutes.participants.map((person) => person.name).join(", ")}</p>
          </section>
        )}
        {minutes.addenda.map((addendum) => (
          <section key={addendum.id} className="border-t border-ink/20 pt-5">
            <h2 className="font-bold">{copy.addendumBy(addendum.author ?? "", formatDayMonth(addendum.at))}</h2>
            <p className="whitespace-pre-line">{addendum.body}</p>
          </section>
        ))}
      </article>
      <div className="no-print mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
        <Button type="button" variant="outline" onClick={() => setAdding(true)}>
          <Plus aria-hidden />
          {copy.addendum}
        </Button>
        {meeting.writesMinutes && (
          <label className="flex min-h-12 items-center gap-3">
            <input
              type="checkbox"
              disabled={pending}
              checked={minutes.openToLeaders}
              onChange={(e) =>
                run(() => setMeeting(meeting.eventId, { openToLeaders: e.target.checked }))
              }
              className="size-6 accent-primary"
            />
            {copy.open}
          </label>
        )}
      </div>
      <p className="no-print mt-2 text-sm text-soft">
        {minutes.openToLeaders ? copy.whoReadsOpen : copy.whoReads}
      </p>
      {error && <ErrorText>{error}</ErrorText>}
      <Sheet open={adding} onClose={() => setAdding(false)} title={copy.addendum}>
        <AddendumForm eventId={meeting.eventId} done={() => setAdding(false)} />
      </Sheet>
    </div>
  );
}

function AddendumForm({ eventId, done }: { eventId: string; done: () => void }) {
  const [body, setBody] = useState("");
  const { pending, error, run } = useAction();
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        run(() => addAddendum(eventId, body), done);
      }}
    >
      <p className="text-soft">{copy.addendumHint}</p>
      <textarea
        aria-label={copy.addendum}
        required
        rows={5}
        maxLength={2000}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        className={fieldClass}
      />
      {error && <ErrorText>{error}</ErrorText>}
      <Button type="submit" disabled={pending}>
        {pending ? t.kit.saving : copy.saveAddendum}
      </Button>
    </form>
  );
}
