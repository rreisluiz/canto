"use client";

import { useId, useState } from "react";
import { Plus } from "lucide-react";
import { ErrorText, Field } from "@/components/kit";
import { Sheet } from "@/components/Sheet";
import { useAction } from "@/components/useAction";
import { Button } from "@/components/ui/button";
import { fieldClass, Input } from "@/components/ui/input";
import { addSermonSeries } from "@/lib/actions/highlights";
import { t } from "@/i18n/pt-BR";

const copy = t.sermonPage;

/** "Nova série": a name and a sentence. */
export function NewSeries() {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const { pending, error, run } = useAction();
  return (
    <>
      <Button type="button" variant="outline" onClick={() => setOpen(true)}>
        <Plus aria-hidden />
        {copy.newSeries}
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} title={copy.newSeries} side="ask">
        <form
          className="flex flex-col gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            run(
              async () => {
                const answer = await addSermonSeries({ name, description });
                return answer.status === "error" ? answer.message : null;
              },
              () => {
                setOpen(false);
                setName("");
                setDescription("");
              },
            );
          }}
        >
          <Field label={copy.seriesName} htmlFor={`${id}-name`} hint={copy.seriesHint}>
            <Input id={`${id}-name`} required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label={copy.seriesDescription} htmlFor={`${id}-about`} optional>
            <textarea
              id={`${id}-about`}
              rows={2}
              maxLength={400}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={fieldClass}
            />
          </Field>
          {error && <ErrorText>{error}</ErrorText>}
          <Button type="submit" disabled={pending} className="self-start">
            {pending ? t.kit.saving : copy.createSeries}
          </Button>
        </form>
      </Sheet>
    </>
  );
}
