"use client";

import { useState, useTransition } from "react";
import { CircleAlert, CircleCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import { applyTemplate } from "@/lib/actions/template";
import { t } from "@/i18n/pt-BR";

const secondary =
  "h-11 border-line bg-surface text-base text-ink shadow-none hover:bg-sunken";

/**
 * "Aplicar às próximas celebrações": how many future celebrations the
 * template reaches (`updateCount`) and which ones were already changed and
 * stay as they are (`skippedDays`: "sábado, 31 de outubro"), then a
 * question before it runs. The page's primary button.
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
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const apply = () =>
    startTransition(async () => {
      const answer = await applyTemplate({ scheduleId });
      setAsking(false);
      setMessage(
        answer.status === "applied"
          ? { ok: true, text: t.template.applied(answer.updated, answer.skipped) }
          : { ok: false, text: answer.status === "error" ? answer.message : t.template.errors.generic },
      );
    });

  const counts = (
    <>
      <p className="text-base">
        {t.template.applyCounts(updateCount, skippedDays.length)}
      </p>
      {skippedDays.length > 0 && (
        <div className="flex flex-col gap-1 text-sm">
          <p className="font-medium">{t.template.applySkipped}</p>
          <ul className="flex flex-col gap-0.5 text-soft">
            {skippedDays.map((day) => (
              <li key={day} className="first-letter:uppercase">
                {day}
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );

  return (
    <section
      aria-labelledby="aplicar"
      className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-4"
    >
      <h2 id="aplicar" className="text-section font-extrabold tracking-tight">
        {t.template.apply}
      </h2>
      {updateCount === 0 ? (
        <p className="text-base text-soft">{t.template.applyNothing}</p>
      ) : (
        <>
          {counts}
          <p className="text-sm text-soft">{t.template.applyWhat}</p>
          <Button
            type="button"
            onClick={() => {
              setMessage(null);
              setAsking(true);
            }}
            className="self-start"
          >
            {t.template.apply}
          </Button>
        </>
      )}
      {message && (
        <p
          role={message.ok ? "status" : "alert"}
          className={`flex items-start gap-1.5 text-sm ${message.ok ? "text-ok" : "text-danger"}`}
        >
          {message.ok ? (
            <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 animate-pop" />
          ) : (
            <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          )}
          {message.text}
        </p>
      )}

      <Dialog open={asking} onOpenChange={setAsking}>
        <DialogContent
          showCloseButton={false}
          className="rounded-lg border-line bg-surface text-ink shadow-none"
        >
          <DialogTitle className="text-section font-extrabold tracking-tight">
            {t.template.applyTitle}
          </DialogTitle>
          <DialogDescription className="text-base text-soft">
            {t.template.applyWhat}
          </DialogDescription>
          {counts}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => setAsking(false)} className={secondary}>
              {t.template.keep}
            </Button>
            <Button type="button" disabled={pending} onClick={apply}>
              {pending ? t.template.applying : t.template.applyConfirm(updateCount)}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
