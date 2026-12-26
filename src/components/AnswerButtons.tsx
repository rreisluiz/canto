"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Check, CircleAlert } from "lucide-react";
import { goldButton, onBandButton } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { answerMyAssignments, type AnswerState } from "@/lib/actions/assignments";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

const idle: AnswerState = { status: "idle" };

const labels = {
  confirmed: { idle: t.myAssignment.confirm, pending: t.myAssignment.confirming },
  declined: { idle: t.myAssignment.decline, pending: t.myAssignment.declining },
};

/**
 * Confirmar (primary) and Recusar (secondary) for all my assignments in an
 * event, or only one (`assignmentId`); only the answers that change something
 * are shown. One form with two submit buttons, so it also works before
 * JavaScript loads. `quiet`: both secondary, so a card keeps one primary
 * button. `describedBy`: the id of what the buttons answer, for screen readers
 * on a page with many cards.
 */
export function AnswerButtons({
  eventId,
  assignmentId,
  confirm,
  decline,
  quiet = false,
  onBand = false,
  describedBy,
}: {
  eventId: string;
  assignmentId?: string;
  confirm: boolean;
  decline: boolean;
  quiet?: boolean;
  /** Over the petróleo band: the gold button and a white outline. */
  onBand?: boolean;
  describedBy?: string;
}) {
  const [state, action] = useActionState(answerMyAssignments, idle);

  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="eventId" value={eventId} />
      {assignmentId && <input type="hidden" name="assignmentId" value={assignmentId} />}
      <div className="flex flex-wrap gap-3">
        {confirm && <AnswerButton answer="confirmed" primary={!quiet} onBand={onBand} describedBy={describedBy} />}
        {decline && <AnswerButton answer="declined" primary={false} onBand={onBand} describedBy={describedBy} />}
      </div>
      {state.status === "error" && (
        <p role="alert" className="flex items-start gap-1.5 text-sm font-semibold">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {state.message}
        </p>
      )}
    </form>
  );
}

function AnswerButton({
  answer,
  primary,
  onBand,
  describedBy,
}: {
  answer: "confirmed" | "declined";
  primary: boolean;
  onBand: boolean;
  describedBy?: string;
}) {
  // `data` is the submitted form, so only the pressed button says "…ando".
  const { pending, data } = useFormStatus();
  const sending = pending && data?.get("answer") === answer;

  return (
    <Button
      type="submit"
      name="answer"
      value={answer}
      disabled={pending}
      aria-describedby={describedBy}
      variant={primary ? "default" : "outline"}
      className={cn(onBand && (primary ? goldButton : onBandButton))}
    >
      {primary && <Check aria-hidden />}
      {sending ? labels[answer].pending : labels[answer].idle}
    </Button>
  );
}
