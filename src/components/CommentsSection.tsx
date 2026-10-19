"use client";

import { useId, useState, useTransition } from "react";
import { CircleAlert, Pencil, Trash2 } from "lucide-react";
import { PersonChip } from "@/components/PersonName";
import { Button } from "@/components/ui/button";
import { addComment, deleteComment, editComment } from "@/lib/actions/comments";
import { canDeleteComment, canEditComment } from "@/lib/domain/comments";
import { formatShortDate, formatTime } from "@/lib/domain/time";
import type { EventComment } from "@/lib/queries/comments";
import { t } from "@/i18n/pt-BR";

const copy = t.comments;
const textarea =
  "w-full rounded-[8px] border border-hairline bg-paper px-3 py-2.5 text-[15px] leading-[22px] text-ink focus-visible:outline-2 focus-visible:outline-brass";
const ghost = "h-11 gap-1.5 px-2 text-sm text-ink hover:bg-paper-sunk";

/**
 * Comentários (Step 7.4): an event's flat list, newest last, each person as
 * a photo label (mine highlighted), when, "editado"; Editar on mine for 15
 * minutes and Excluir on mine (the admin's on anyone's), with a question;
 * then "Escrever um comentário" and "Comentar". No replies, no realtime:
 * the page refreshes after each change. Never printed.
 */
export function CommentsSection({
  eventId,
  comments,
  meId,
  isAdmin,
  now,
}: {
  eventId: string;
  comments: EventComment[];
  meId: string;
  isAdmin: boolean;
  now: Date;
}) {
  const id = useId();
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState<{ id: string; body: string } | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const viewer = { personId: meId, isAdmin };

  const run = (action: () => Promise<string | null>, done: () => void) =>
    startTransition(async () => {
      const failed = await action();
      setError(failed);
      if (!failed) done();
    });

  return (
    <section aria-labelledby={`${id}-title`} className="no-print flex flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <h2 id={`${id}-title`} className="font-display text-lg leading-6 font-medium">
          {copy.title}
        </h2>
        <p className="text-xs leading-4 text-stone">{copy.hint}</p>
      </div>
      <div className="flex flex-col gap-3 rounded-[12px] border border-hairline bg-paper p-4">
        {comments.length === 0 ? (
          <p className="text-[15px] leading-[22px] text-stone">{copy.empty}</p>
        ) : (
          <ol className="stagger flex flex-col divide-y divide-hairline">
            {comments.map((comment) => {
              const mine = comment.personId === meId;
              const removed = comment.deletedAt !== null;
              return (
                <li key={comment.id} className="flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <PersonChip
                      name={comment.personName}
                      photoPath={comment.photoPath}
                      isMe={mine}
                      size="xs"
                    />
                    <span className="tabular text-xs leading-4 text-stone">
                      {formatShortDate(comment.createdAt, now)}, {formatTime(comment.createdAt)}
                      {comment.editedAt && !removed && ` · ${copy.edited}`}
                    </span>
                  </div>
                  {removed ? (
                    <p className="text-sm leading-5 text-stone italic">{copy.removed}</p>
                  ) : editing?.id === comment.id ? (
                    <div className="flex animate-fade-down flex-col gap-2">
                      <label htmlFor={`${id}-edit`} className="sr-only">
                        {copy.editComment}
                      </label>
                      <textarea
                        id={`${id}-edit`}
                        rows={3}
                        maxLength={1000}
                        value={editing.body}
                        onChange={(e) => setEditing({ id: comment.id, body: e.target.value })}
                        className={textarea}
                      />
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          disabled={pending}
                          onClick={() =>
                            run(() => editComment({ id: comment.id, body: editing.body }), () => setEditing(null))
                          }
                          className="h-11 border-hairline bg-paper text-[15px] text-ink shadow-none hover:bg-paper-sunk"
                        >
                          {copy.save}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() => setEditing(null)}
                          className="h-11 text-[15px]"
                        >
                          {copy.cancel}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-[15px] leading-[22px] break-words whitespace-pre-line">{comment.body}</p>
                  )}
                  {!removed && editing?.id !== comment.id && (
                    <div className="-ml-2 flex flex-wrap gap-1">
                      {canEditComment(viewer, comment, now) && (
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() => {
                            setError(null);
                            setEditing({ id: comment.id, body: comment.body });
                          }}
                          aria-label={copy.editComment}
                          className={ghost}
                        >
                          <Pencil aria-hidden className="size-4" />
                          {copy.edit}
                        </Button>
                      )}
                      {canDeleteComment(viewer, comment) && (
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() => {
                            setError(null);
                            setRemoving(comment.id);
                          }}
                          aria-label={copy.deleteComment}
                          className={`${ghost} hover:text-wine`}
                        >
                          <Trash2 aria-hidden className="size-4" />
                          {copy.delete}
                        </Button>
                      )}
                    </div>
                  )}
                  {removing === comment.id && (
                    <div className="flex animate-fade-down flex-col gap-2 rounded-[8px] bg-wine-tint px-3 py-3">
                      <p className="text-sm leading-5 font-semibold text-wine">{copy.deleteTitle}</p>
                      <p className="text-sm leading-5 text-ink">{copy.deleteBody}</p>
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          disabled={pending}
                          onClick={() => run(() => deleteComment({ id: comment.id }), () => setRemoving(null))}
                          className="h-11 bg-wine text-[15px] text-paper hover:bg-wine/90"
                        >
                          {copy.deleteConfirm}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() => setRemoving(null)}
                          className="h-11 text-[15px]"
                        >
                          {copy.keep}
                        </Button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        )}

        <div className="flex flex-col gap-2 border-t border-hairline pt-3">
          <label htmlFor={`${id}-new`} className="text-sm leading-5 font-medium">
            {copy.write}
          </label>
          <textarea
            id={`${id}-new`}
            rows={2}
            maxLength={1000}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className={textarea}
          />
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => run(() => addComment({ eventId, body: draft }), () => setDraft(""))}
            className="h-11 self-start border-hairline bg-paper text-[15px] text-ink shadow-none hover:bg-paper-sunk"
          >
            {pending ? copy.sending : copy.send}
          </Button>
        </div>

        {error && (
          <p role="alert" className="flex items-start gap-1.5 text-sm text-wine">
            <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
            {error}
          </p>
        )}
      </div>
    </section>
  );
}
