"use client";

import { useId, useState, useTransition } from "react";
import { CircleAlert, CircleCheck } from "lucide-react";
import { Disclosure } from "@/components/Disclosure";
import { Button } from "@/components/ui/button";
import { saveGuidelines } from "@/lib/actions/teams";
import { guidelineItems } from "@/lib/domain/ministries";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

const copy = t.guidelinesEditor;
const control =
  "min-h-11 w-full rounded-[8px] border border-hairline bg-paper px-3 py-2.5 text-[15px] leading-[22px] text-ink focus-visible:outline-2 focus-visible:outline-brass";

function GuidelineList({ items }: { items: string[] }) {
  return (
    <ul className="flex list-disc flex-col gap-1 pl-5 text-sm leading-5">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}

/**
 * A ministry's "Orientações" in its team panel (Step 7.6), in an accordion.
 * Its leaders and admin edit the text (one per line) with a preview drawn
 * as Minhas escalas shows it, and "Salvar orientações"; everyone else reads
 * the list.
 */
export function GuidelinesEditor({
  ministryId,
  guidelines,
  editable,
}: {
  ministryId: string;
  guidelines: string | null;
  editable: boolean;
}) {
  const id = useId();
  const [text, setText] = useState(guidelines ?? "");
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const items = guidelineItems(editable ? text : guidelines);
  const changed = text.trim() !== (guidelines ?? "").trim();

  const save = () =>
    startTransition(async () => {
      const result = await saveGuidelines({ ministryId, guidelines: text });
      setError(result.status === "error" ? result.message : null);
      setSaved(result.status === "ok");
    });

  return (
    <Disclosure
      className="mx-4 rounded-[8px] border border-hairline"
      triggerClassName="px-3 py-1.5"
      contentClassName="px-3 pb-3"
      summary={<span className="font-display text-base leading-6 font-medium">{copy.title}</span>}
    >
      {editable ? (
        <div className="grid gap-3 md:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-text`} className="sr-only">
              {copy.title}
            </label>
            <textarea
              id={`${id}-text`}
              rows={6}
              maxLength={2000}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setSaved(false);
              }}
              aria-describedby={`${id}-hint`}
              className={control}
            />
            <p id={`${id}-hint`} className="text-sm leading-5 text-stone">
              {copy.hint}
            </p>
            <div className="flex min-h-11 flex-wrap items-center gap-3">
              {changed && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={pending}
                  onClick={save}
                  className="h-11 border-hairline bg-paper text-[15px] font-semibold text-ink shadow-none hover:bg-paper-sunk"
                >
                  {pending ? copy.saving : copy.save}
                </Button>
              )}
              {saved && !changed && (
                <span role="status" className="inline-flex animate-pop items-center gap-1.5 text-sm text-olive">
                  <CircleCheck aria-hidden className="size-4" />
                  {copy.saved}
                </span>
              )}
            </div>
            {error && (
              <p role="alert" className="flex items-start gap-1.5 text-sm text-wine">
                <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
                {error}
              </p>
            )}
          </div>
          <div className="flex flex-col gap-1.5">
            <p className="text-xs leading-4 font-semibold tracking-wide text-stone uppercase">{copy.preview}</p>
            <div className={cn("rounded-[8px] bg-paper-sunk px-3 py-2.5", items.length === 0 && "text-sm text-stone")}>
              {items.length > 0 ? <GuidelineList items={items} /> : copy.empty}
            </div>
          </div>
        </div>
      ) : items.length > 0 ? (
        <GuidelineList items={items} />
      ) : (
        <p className="text-sm leading-5 text-stone">{copy.empty}</p>
      )}
    </Disclosure>
  );
}
