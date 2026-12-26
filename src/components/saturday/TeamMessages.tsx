"use client";

import { useId, useState } from "react";
import { Send, X } from "lucide-react";
import { ErrorText, Field, SectionTitle } from "@/components/kit";
import { useAction } from "@/components/useAction";
import { Button } from "@/components/ui/button";
import { fieldClass, Input } from "@/components/ui/input";
import { deleteMessage, leaveMessage } from "@/lib/actions/saturday";
import type { TeamMessage } from "@/lib/queries/programacao";
import { t } from "@/i18n/pt-BR";

const copy = t.saturday.messages;

/**
 * "Recados entre equipes": one sentence from a team to another, read by who
 * leads or serves on this day. No replies: the next step is to talk.
 */
export function TeamMessages({
  eventId,
  messages,
  from,
  to,
  meId,
  isAdmin,
  write = true,
}: {
  eventId: string;
  messages: TeamMessage[];
  /** The ministries I may speak for. */
  from: { id: string; name: string }[];
  to: { id: string; name: string }[];
  meId: string;
  isAdmin: boolean;
  write?: boolean;
}) {
  const id = useId();
  const [fromId, setFromId] = useState(from[0]?.id ?? "");
  const [toId, setToId] = useState(to.find((m) => m.id !== from[0]?.id)?.id ?? "");
  const [body, setBody] = useState("");
  const { pending, error, run } = useAction();

  return (
    <section aria-labelledby={`${id}-title`}>
      <SectionTitle id={`${id}-title`}>{copy.title}</SectionTitle>
      <p className="mt-1 text-sm text-soft">{copy.hint}</p>
      <ul className="mt-3 flex flex-col gap-2.5">
        {messages.map((message) => (
          <li key={message.id} className="flex items-start gap-2 rounded-lg rounded-tl-none bg-papyrus px-5 py-4">
            <div className="min-w-0 flex-1">
              <p>{message.body}</p>
              {message.fromName && message.toName && (
                <p className="mt-1 text-sm text-soft">{copy.line(message.fromName, message.toName)}</p>
              )}
            </div>
            {(isAdmin || message.authorId === meId) && (
              <button
                type="button"
                aria-label={copy.remove}
                title={copy.remove}
                disabled={pending}
                onClick={() => run(() => deleteMessage(message.id))}
                className="-mr-2 grid size-11 shrink-0 place-items-center rounded-md hover:bg-ink/8"
              >
                <X aria-hidden className="size-5" />
              </button>
            )}
          </li>
        ))}
        {messages.length === 0 && <li className="text-soft">{copy.none}</li>}
      </ul>
      {write && from.length > 0 && (
        <form
          className="mt-4 flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            run(
              () => leaveMessage(eventId, fromId, toId, body),
              () => setBody(""),
            );
          }}
        >
          {from.length > 1 && (
            <Field label={copy.from} htmlFor={`${id}-from`} className="min-w-36 flex-1">
              <select id={`${id}-from`} value={fromId} onChange={(e) => setFromId(e.target.value)} className={fieldClass}>
                {from.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label={copy.to} htmlFor={`${id}-to`} className="min-w-36 flex-1">
            <select id={`${id}-to`} value={toId} onChange={(e) => setToId(e.target.value)} className={fieldClass}>
              {to.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label={copy.text} htmlFor={`${id}-body`} className="min-w-52 flex-[2]">
            <Input
              id={`${id}-body`}
              value={body}
              maxLength={280}
              placeholder={copy.placeholder}
              onChange={(e) => setBody(e.target.value)}
            />
          </Field>
          <Button type="submit" variant="outline" disabled={pending}>
            <Send aria-hidden />
            {copy.send}
          </Button>
          {error && <ErrorText>{error}</ErrorText>}
        </form>
      )}
    </section>
  );
}
