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
  "h-11 border-hairline bg-paper text-[15px] text-ink shadow-none hover:bg-paper-sunk";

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
      <p className="text-[15px] leading-[22px]">
        {t.template.applyCounts(updateCount, skippedDays.length)}
      </p>
      {skippedDays.length > 0 && (
        <div className="flex flex-col gap-1 text-sm leading-5">
          <p className="font-medium">{t.template.applySkipped}</p>
          <ul className="flex flex-col gap-0.5 text-stone">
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
      className="flex flex-col gap-3 rounded-[12px] border border-hairline bg-paper p-4"
    >
      <h2 id="aplicar" className="font-display text-lg leading-6 font-medium">
        {t.template.apply}
      </h2>
      {updateCount === 0 ? (
        <p className="text-[15px] leading-[22px] text-stone">{t.template.applyNothing}</p>
      ) : (
        <>
          {counts}
          <p className="text-sm leading-5 text-stone">{t.template.applyWhat}</p>
          <Button
            type="button"
            onClick={() => {
              setMessage(null);
              setAsking(true);
            }}
            className="h-11 self-start text-[15px]"
          >
            {t.template.apply}
          </Button>
        </>
      )}
      {message && (
        <p
          role={message.ok ? "status" : "alert"}
          className={`flex items-start gap-1.5 text-sm ${message.ok ? "text-olive" : "text-wine"}`}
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
          className="rounded-[12px] border-hairline bg-paper text-ink shadow-none"
        >
          <DialogTitle className="font-display text-lg leading-6 font-medium">
            {t.template.applyTitle}
          </DialogTitle>
          <DialogDescription className="text-[15px] leading-[22px] text-stone">
            {t.template.applyWhat}
          </DialogDescription>
          {counts}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => setAsking(false)} className={secondary}>
              {t.template.keep}
            </Button>
            <Button type="button" disabled={pending} onClick={apply} className="h-11 text-[15px]">
              {pending ? t.template.applying : t.template.applyConfirm(updateCount)}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
