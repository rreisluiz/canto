"use client";

import { useId, useState } from "react";
import { Mail } from "lucide-react";
import { ErrorText, Field, Mark } from "@/components/kit";
import { Sheet } from "@/components/Sheet";
import { useAction } from "@/components/useAction";
import { Button } from "@/components/ui/button";
import { fieldClass, Input } from "@/components/ui/input";
import { sendReaderMessage } from "@/lib/actions/readers";
import { t } from "@/i18n/pt-BR";

const copy = t.publicPages.message;
const EMPTY = { name: "", contact: "", body: "", website: "" };

/** "Quer conversar sobre este texto?": a private message, no login needed. */
export function ReaderMessageForm({ slug, author }: { slug: string; author: string | null }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [values, setValues] = useState(EMPTY);
  const { pending, error, run } = useAction();
  const set = (patch: Partial<typeof EMPTY>) => setValues((now) => ({ ...now, ...patch }));
  const label = author ? copy.write(author) : copy.writeTeam;

  return (
    <section className="no-print mt-12">
      <h2 className="text-section font-extrabold">{copy.title}</h2>
      <p className="mt-1 mb-4">{copy.hint}</p>
      <div role="status">{sent && <Mark tone="ok">{copy.sent}</Mark>}</div>
      {!sent && (
        <Button type="button" variant="outline" onClick={() => setOpen(true)}>
          <Mail aria-hidden />
          {label}
        </Button>
      )}
      <Sheet open={open} onClose={() => setOpen(false)} title={label} side="ask">
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            run(
              () => sendReaderMessage({ ...values, slug }),
              () => {
                setOpen(false);
                setSent(true);
              },
            );
          }}
        >
          <Field label={copy.name} htmlFor={`${id}-name`}>
            <Input id={`${id}-name`} required maxLength={80} autoComplete="name" value={values.name} onChange={(e) => set({ name: e.target.value })} />
          </Field>
          <Field label={copy.contact} htmlFor={`${id}-contact`} hint={copy.contactHint} optional>
            <Input id={`${id}-contact`} maxLength={120} value={values.contact} onChange={(e) => set({ contact: e.target.value })} />
          </Field>
          <Field label={copy.body} htmlFor={`${id}-body`}>
            <textarea id={`${id}-body`} required rows={5} maxLength={2000} value={values.body} onChange={(e) => set({ body: e.target.value })} className={fieldClass} />
          </Field>
          <input
            type="text"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden
            value={values.website}
            onChange={(e) => set({ website: e.target.value })}
            className="absolute -left-[9999px] size-px"
          />
          {error && <ErrorText>{error}</ErrorText>}
          <Button type="submit" disabled={pending}>
            {pending ? t.auth.sending : copy.send}
          </Button>
        </form>
      </Sheet>
    </section>
  );
}
