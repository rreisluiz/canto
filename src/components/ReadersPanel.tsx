"use client";

import { Check, Trash2 } from "lucide-react";
import { Mark, Rows, SectionTitle } from "@/components/kit";
import { ActionButton } from "@/components/useAction";
import {
  approveComment,
  deleteComment,
  deleteMessage,
  setMessageDone,
} from "@/lib/actions/texts";
import { formatDayMonth } from "@/lib/domain/time";
import type { ReaderMessage, WaitingComment } from "@/lib/queries/texts";
import { t } from "@/i18n/pt-BR";

const copy = t.texts.readers;

/** What readers of the Canto Diário wrote: private messages, and comments that wait for a yes. */
export function ReadersPanel({
  messages,
  comments,
}: {
  messages: ReaderMessage[];
  comments: WaitingComment[];
}) {
  return (
    <div className="grid gap-x-12 gap-y-10 lg:grid-cols-2">
      <section>
        <SectionTitle className="mb-3">{copy.messages}</SectionTitle>
        {messages.length === 0 && <p className="text-soft">{copy.messagesEmpty}</p>}
        <Rows>
          {messages.map((m) => (
            <li key={m.id} className="flex flex-col gap-2 py-4">
              <p className="flex flex-wrap items-center gap-x-3 font-bold">
                {m.name}
                <span className="text-sm font-medium text-soft">{formatDayMonth(m.createdAt)}</span>
                {m.done && <Mark tone="ok">{copy.answered}</Mark>}
              </p>
              <p className="whitespace-pre-line">{m.body}</p>
              <p className="text-sm text-soft">
                {[m.textTitle && copy.about(m.textTitle), m.contact && copy.contact(m.contact)]
                  .filter(Boolean)
                  .join(". ")}
              </p>
              <div className="flex flex-wrap gap-2">
                <ActionButton
                  size="sm"
                  variant="outline"
                  action={() => setMessageDone(m.id, !m.done)}
                >
                  {m.done ? copy.undone : copy.done}
                </ActionButton>
                <ActionButton size="sm" variant="ghost" action={() => deleteMessage(m.id)}>
                  <Trash2 aria-hidden />
                  {copy.delete}
                </ActionButton>
              </div>
            </li>
          ))}
        </Rows>
      </section>
      <section>
        <SectionTitle className="mb-3">{copy.comments}</SectionTitle>
        {comments.length === 0 && <p className="text-soft">{copy.commentsEmpty}</p>}
        <Rows>
          {comments.map((c) => (
            <li key={c.id} className="flex flex-col gap-2 py-4">
              <p className="flex flex-wrap items-center gap-x-3 font-bold">
                {c.name}
                <Mark tone={c.approved ? "ok" : "warn"}>
                  {c.approved ? copy.approved : copy.waiting}
                </Mark>
              </p>
              <p className="whitespace-pre-line">{c.body}</p>
              <p className="text-sm text-soft">{copy.about(c.textTitle)}</p>
              <div className="flex flex-wrap gap-2">
                {!c.approved && (
                  <ActionButton size="sm" action={() => approveComment(c.id)}>
                    <Check aria-hidden />
                    {copy.approve}
                  </ActionButton>
                )}
                <ActionButton size="sm" variant="ghost" action={() => deleteComment(c.id)}>
                  <Trash2 aria-hidden />
                  {copy.delete}
                </ActionButton>
              </div>
            </li>
          ))}
        </Rows>
      </section>
    </div>
  );
}
