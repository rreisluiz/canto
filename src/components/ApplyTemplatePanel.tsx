"use client";

import { useState, useTransition } from "react";
import { CircleCheck } from "lucide-react";
import { Disclosure } from "@/components/Disclosure";
import { ErrorText, Mark } from "@/components/kit";
import { Sheet } from "@/components/Sheet";
import { Button } from "@/components/ui/button";
import { applyTemplate } from "@/lib/actions/template";
import { t } from "@/i18n/pt-BR";

const copy = t.template;

/**
 * How many future Saturdays can take the model's changes, which ones
 * somebody already edited (they stay), and "Aplicar", asked first: it
 * writes over many days at once.
 */
export function ApplyTemplatePanel({
  scheduleId,
  updateCount,
  skippedDays,
}: {
  scheduleId: string;
  updateCount: number;
  skippedDays: string[];
}) {
  const [asking, setAsking] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const apply = () =>
    startTransition(async () => {
      const answer = await applyTemplate({ scheduleId });
      setAsking(false);
      setDone(answer.status === "applied" ? copy.applied(answer.updated, answer.skipped) : null);
      setError(answer.status === "error" ? answer.message : null);
    });

  return (
    <section className="rounded-lg bg-primary/10 px-5 py-5">
      <h2 className="font-extrabold">
        {updateCount === 0 ? copy.applyNothing : copy.applyTitle(updateCount)}
      </h2>
      {updateCount > 0 && <p>{copy.applyBody(skippedDays.length)}</p>}
      {skippedDays.length > 0 && (
        <Disclosure summary={copy.applySkipped} triggerClassName="font-bold">
          <ul className="pb-2">
            {skippedDays.map((day) => (
              <li key={day} className="first-letter:uppercase">
                {day}
              </li>
            ))}
          </ul>
        </Disclosure>
      )}
      {updateCount > 0 && (
        <Button type="button" variant="outline" className="mt-3 bg-page" onClick={() => setAsking(true)}>
          {copy.applyConfirm(updateCount)}
        </Button>
      )}
      <div role="status" className="mt-3 empty:hidden">
        {done && (
          <Mark tone="ok" icon={CircleCheck}>
            {done}
          </Mark>
        )}
        {error && <ErrorText>{error}</ErrorText>}
      </div>
      <Sheet
        open={asking}
        onClose={() => setAsking(false)}
        title={copy.applyAsk(updateCount)}
        side="ask"
      >
        <p>{copy.applyWhat}</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Button type="button" disabled={pending} onClick={apply}>
            {pending ? copy.applying : copy.applyConfirm(updateCount)}
          </Button>
          <Button type="button" variant="outline" onClick={() => setAsking(false)}>
            {copy.keep}
          </Button>
        </div>
      </Sheet>
    </section>
  );
}
