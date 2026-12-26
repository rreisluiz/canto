"use client";

import { useId, useState, useTransition } from "react";
import { ErrorText, Mark } from "@/components/kit";
import { setPublicAuthor } from "@/lib/actions/people";
import { t } from "@/i18n/pt-BR";

const copy = t.profile.publicAuthor;

/** Meu perfil: whether my name signs texts of the Canto Diário. Mine to give and to take back. */
export function PublicAuthorForm({ allowed }: { allowed: boolean }) {
  const id = useId();
  const [value, setValue] = useState(allowed);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <div>
      <label className="flex cursor-pointer items-start gap-4">
        <input
          type="checkbox"
          checked={value}
          disabled={pending}
          aria-describedby={`${id}-hint`}
          onChange={(e) => {
            const next = e.target.checked;
            setValue(next);
            startTransition(async () => {
              const answer = await setPublicAuthor(next);
              const failed = answer.status === "error";
              setError(failed ? answer.message : null);
              setSaved(!failed);
              if (failed) setValue(!next);
            });
          }}
          className="mt-1 size-6 shrink-0 accent-primary"
        />
        <span>
          <span className="font-semibold">{copy.label}</span>
          <span id={`${id}-hint`} className="block text-sm text-soft">
            {copy.hint}
          </span>
        </span>
      </label>
      <div role="status" className="mt-2">
        {saved && <Mark tone="ok">{t.profile.saved}</Mark>}
      </div>
      {error && <ErrorText>{error}</ErrorText>}
    </div>
  );
}
