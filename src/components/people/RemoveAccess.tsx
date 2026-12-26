"use client";

import { ActionButton } from "@/components/useAction";
import { removeAccess } from "@/lib/actions/access";
import { t } from "@/i18n/pt-BR";

/** "Retirar": one access given to one person. */
export function RemoveAccess({ id, label }: { id: string; label: string }) {
  return (
    <ActionButton
      action={removeAccess.bind(null, id)}
      variant="ghost"
      aria-label={t.accessPage.removeLabel(label)}
      className="px-2 text-primary underline decoration-1 underline-offset-4"
    >
      {t.accessPage.remove}
    </ActionButton>
  );
}
