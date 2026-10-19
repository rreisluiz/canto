"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { CircleAlert, Eye, EyeOff, Pencil, Pin, PinOff, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  deleteAnnouncement,
  setAnnouncementHidden,
  setAnnouncementPinned,
} from "@/lib/actions/announcements";
import { t } from "@/i18n/pt-BR";

const copy = t.avisosEditor;
const ghost = "h-11 gap-1.5 px-3 text-sm text-ink hover:bg-paper-sunk";

/**
 * An aviso's actions in the editor's list: Editar (manual avisos), Ocultar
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
      <div className="flex flex-wrap gap-1">
        {manual && (
          <Button asChild variant="ghost" className={ghost}>
            <Link href={`/gestao/midia/avisos/${id}`} aria-label={copy.editAviso(title)}>
              <Pencil aria-hidden className="size-4" />
              {copy.edit}
            </Link>
          </Button>
        )}
        <Button
          type="button"
          variant="ghost"
          disabled={pending}
          onClick={() => run(() => setAnnouncementHidden(id, !hidden))}
          className={ghost}
        >
          {hidden ? <Eye aria-hidden className="size-4" /> : <EyeOff aria-hidden className="size-4" />}
          {hidden ? copy.show : copy.hide}
        </Button>
        <Button
          type="button"
          variant="ghost"
          disabled={pending}
          onClick={() => run(() => setAnnouncementPinned(id, !pinned))}
          className={ghost}
        >
          {pinned ? <PinOff aria-hidden className="size-4" /> : <Pin aria-hidden className="size-4" />}
          {pinned ? copy.unpin : copy.pin}
        </Button>
        {manual && (
          <Button
            type="button"
            variant="ghost"
            disabled={pending}
            onClick={() => {
              setError(null);
              setConfirming(true);
            }}
            className={`${ghost} hover:text-wine`}
          >
            <Trash2 aria-hidden className="size-4" />
            {copy.delete}
          </Button>
        )}
      </div>
      {confirming && (
        <div className="flex max-w-md animate-fade-down flex-col gap-2 rounded-[8px] bg-wine-tint px-3 py-3">
          <p className="text-sm leading-5 font-semibold text-wine">{copy.deleteTitle(title)}</p>
          <p className="text-sm leading-5 text-ink">{copy.deleteBody}</p>
          <div className="flex gap-2">
            <Button
              type="button"
              disabled={pending}
              onClick={() => run(() => deleteAnnouncement(id))}
              className="h-11 bg-wine text-[15px] text-paper hover:bg-wine/90"
            >
              {copy.deleteConfirm}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setConfirming(false)}
              className="h-11 text-[15px]"
            >
              {copy.keep}
            </Button>
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="flex items-start gap-1.5 text-sm text-wine">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}
