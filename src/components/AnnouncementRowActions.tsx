"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { CircleAlert, Eye, EyeOff, Pin, PinOff, Trash2 } from "lucide-react";
import { RowMenu } from "@/components/RowMenu";
import { Button } from "@/components/ui/button";
import {
  deleteAnnouncement,
  setAnnouncementHidden,
  setAnnouncementPinned,
} from "@/lib/actions/announcements";
import { t } from "@/i18n/pt-BR";

const copy = t.avisosEditor;

/**
 * An aviso's actions in the editor's list: Editar (manual avisos), and in
 * "⋯" Ocultar
 * / Mostrar de novo, Fixar / Desafixar, and Excluir (manual only, with a
 * question first). Each saves at once and the list refreshes.
 */
export function AnnouncementRowActions({
  id,
  title,
  manual,
  hidden,
  pinned,
}: {
  id: string;
  title: string;
  manual: boolean;
  hidden: boolean;
  pinned: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const run = (action: () => Promise<string | null>) =>
    startTransition(async () => {
      setError(await action());
    });

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-end gap-1">
        {manual && (
          <Button asChild variant="outline">
            <Link href={`/gestao/comunicacao/avisos/${id}`} aria-label={copy.editAviso(title)}>
              {copy.edit}
            </Link>
          </Button>
        )}
        <RowMenu
          of={title}
          actions={[
            {
              label: hidden ? copy.show : copy.hide,
              icon: hidden ? Eye : EyeOff,
              disabled: pending,
              onSelect: () => run(() => setAnnouncementHidden(id, !hidden)),
            },
            {
              label: pinned ? copy.unpin : copy.pin,
              icon: pinned ? PinOff : Pin,
              disabled: pending,
              onSelect: () => run(() => setAnnouncementPinned(id, !pinned)),
            },
            manual && {
              label: copy.delete,
              icon: Trash2,
              danger: true,
              disabled: pending,
              onSelect: () => {
                setError(null);
                setConfirming(true);
              },
            },
          ]}
        />
      </div>
      {confirming && (
        <div className="flex max-w-md animate-fade-down flex-col gap-2 rounded-md bg-danger-tint px-3 py-3">
          <p className="text-sm font-semibold text-danger">{copy.deleteTitle(title)}</p>
          <p className="text-sm text-ink">{copy.deleteBody}</p>
          <div className="flex gap-2">
            <Button
              type="button"
              disabled={pending}
              onClick={() => run(() => deleteAnnouncement(id))}
              className="bg-danger text-surface hover:bg-danger/90"
            >
              {copy.deleteConfirm}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setConfirming(false)}
             
            >
              {copy.keep}
            </Button>
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="flex items-start gap-1.5 text-sm text-danger">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}
