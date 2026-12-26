"use client";

import { useId, useState, useTransition, type FormEvent } from "react";
import { CircleAlert, CircleCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { fieldClass, Input } from "@/components/ui/input";
import { saveMyPhone } from "@/lib/actions/people";
import { t } from "@/i18n/pt-BR";

const control = fieldClass;
const { profile } = t;

/** Meu perfil: my phone (WhatsApp), saved with "Guardar telefone" and a quiet "Guardado". */
export function MyPhoneForm({ phone }: { phone: string | null }) {
  const id = useId();
  const [value, setValue] = useState(phone ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    startTransition(async () => {
      setError(null);
      setSaved(false);
      const answer = await saveMyPhone({ phone: value });
      if (answer.status === "error") setError(answer.message);
      else setSaved(true);
    });
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-1.5">
      <label htmlFor={`${id}-phone`} className="font-bold">
        {profile.phone}
      </label>
      <div className="flex flex-wrap gap-2">
        <Input
          id={`${id}-phone`}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          maxLength={40}
          placeholder="(11) 98877-4410"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setSaved(false);
            setError(null);
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-hint`}
          className={`${control} tabular max-w-xs`}
        />
        <Button
          type="submit"
          disabled={pending}
        >
          {pending ? profile.saving : profile.save}
        </Button>
      </div>
      <p id={`${id}-hint`} className="text-xs text-soft">
        {profile.phoneHint}
      </p>
      {saved && (
        <p role="status" className="inline-flex items-center gap-1.5 text-sm text-ok">
          <CircleCheck aria-hidden className="size-4 animate-pop" />
          {profile.saved}
        </p>
      )}
      {error && (
        <p role="alert" className="flex items-start gap-1.5 text-sm text-danger">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      )}
    </form>
  );
}
