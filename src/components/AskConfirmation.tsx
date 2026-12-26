"use client";

import { useState, useTransition } from "react";
import { Send } from "lucide-react";
import { ErrorText, Mark, Rows } from "@/components/kit";
import { EpopeiaMark } from "@/components/Logo";
import { PersonAvatar } from "@/components/PersonName";
import { Sheet } from "@/components/Sheet";
import { Button } from "@/components/ui/button";
import { fieldClass } from "@/components/ui/input";
import { askConfirmation } from "@/lib/actions/confirmation";
import { firstName, joinNames } from "@/lib/domain/people";
import { formatDateLong, formatTime } from "@/lib/domain/time";
import { t } from "@/i18n/pt-BR";

const copy = t.confirmAsk;

export type AskEvent = {
  id: string;
  title: string;
  startsAt: Date;
  people: {
    personId: string;
    name: string;
    photo: string | null;
    jobs: string[];
    status: "pending" | "confirmed" | "declined";
    hasPhone: boolean;
    /** "hoje", "há 2 dias"; null = never sent. */
    sent: string | null;
  }[];
};

/**
 * "Pedir confirmação": the team's people on one day, each with their own
 * WhatsApp message. Canto prepares it; the leader sends it.
 */
export function AskConfirmation({
  ministry,
  events,
}: {
  ministry: { id: string; name: string };
  events: AskEvent[];
}) {
  const [open, setOpen] = useState(false);
  const [eventId, setEventId] = useState(events[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const event = events.find((e) => e.id === eventId) ?? events[0];
  const first = event?.people.find((p) => p.status === "pending") ?? event?.people[0];

  const send = (personId: string) => {
    // Opened on the click itself, or the browser blocks it as a pop-up.
    const chat = window.open("", "_blank");
    setSending(personId);
    startTransition(async () => {
      setError(null);
      const answer = await askConfirmation({ personId, eventId: event.id, ministryId: ministry.id });
      setSending(null);
      if (answer.status === "error") {
        chat?.close();
        setError(answer.message);
      } else if (chat) chat.location.href = answer.url;
      else window.location.href = answer.url;
    });
  };

  return (
    <>
      <Button type="button" onClick={() => setOpen(true)} disabled={events.length === 0}>
        <Send aria-hidden />
        {copy.open}
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} title={copy.open}>
        {event && (
          <div className="flex flex-col gap-6">
            <p>
              <b>{ministry.name}.</b> {copy.intro}
            </p>
            <label className="flex flex-col gap-1.5 font-bold">
              {copy.event}
              <select value={event.id} onChange={(e) => setEventId(e.target.value)} className={fieldClass}>
                {events.map((e) => (
                  <option key={e.id} value={e.id}>
                    {formatDateLong(e.startsAt)}
                    {e.title !== t.event.celebration ? `, ${e.title}` : ""}
                  </option>
                ))}
              </select>
            </label>
            {event.people.length === 0 ? (
              <p className="text-soft">{copy.nobody}</p>
            ) : (
              <Rows>
                {event.people.map((person) => (
                  <li key={person.personId} className="flex items-center gap-3 py-3">
                    <PersonAvatar name={person.name} photoPath={person.photo} size="md" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold">{person.name}</span>
                      <span className="block text-xs text-soft">{joinNames(person.jobs)}</span>
                      {!person.hasPhone && person.status === "pending" && (
                        <span className="block text-xs text-soft">{copy.noPhone}</span>
                      )}
                      {person.sent && person.status === "pending" && (
                        <Mark tone="ok">{copy.sent(person.sent)}</Mark>
                      )}
                    </span>
                    {person.status === "confirmed" ? (
                      <Mark tone="ok">{t.kit.answers.confirmed}</Mark>
                    ) : person.status === "declined" ? (
                      <Mark tone="danger">{t.kit.answers.declined}</Mark>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        disabled={sending !== null}
                        onClick={() => send(person.personId)}
                        aria-label={copy.sendTo(person.name)}
                      >
                        <Send aria-hidden />
                        {person.sent ? copy.again : copy.send}
                      </Button>
                    )}
                  </li>
                ))}
              </Rows>
            )}
            {error && <ErrorText>{error}</ErrorText>}
            {first && (
              <figure className="flex flex-col gap-2">
                <figcaption className="font-bold">{copy.preview(firstName(first.name))}</figcaption>
                <div className="overflow-hidden rounded-lg bg-ok-tint p-2.5">
                  <div className="overflow-hidden rounded-md bg-surface">
                    <div className="grid h-[84px] place-items-center bg-band text-white">
                      <EpopeiaMark className="h-12" dots="fill-gold-night" />
                    </div>
                    <p className="px-3.5 py-3 text-sm">
                      <b className="block">
                        {t.personalLink.question(firstName(first.name), joinNames(first.jobs))}
                      </b>
                      <span className="text-soft">
                        {formatDateLong(event.startsAt)}, {t.kit.at(formatTime(event.startsAt))}
                      </span>
                    </p>
                  </div>
                </div>
              </figure>
            )}
            <p className="text-sm text-soft">{copy.youSend}</p>
            <Button type="button" className="self-start" onClick={() => setOpen(false)}>
              {copy.done}
            </Button>
          </div>
        )}
      </Sheet>
    </>
  );
}
