"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { CircleAlert } from "lucide-react";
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
 * event; only the answers that change something are shown. One form with two
 * submit buttons, so it also works before JavaScript loads. `describedBy`: the
 * id of what the buttons answer, for screen readers on a page with many cards.
 */
export function AnswerButtons({
  eventId,
  confirm,
  decline,
  describedBy,
}: {
  eventId: string;
  confirm: boolean;
  decline: boolean;
  describedBy?: string;
}) {
  const [state, action] = useActionState(answerMyAssignments, idle);

  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="eventId" value={eventId} />
      <div className="flex gap-2">
        {confirm && <AnswerButton answer="confirmed" describedBy={describedBy} />}
        {decline && <AnswerButton answer="declined" describedBy={describedBy} />}
      </div>
      {state.status === "error" && (
        <p role="alert" className="flex items-start gap-1.5 text-sm text-wine">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {state.message}
        </p>
      )}
    </form>
  );
}

function AnswerButton({
  answer,
  describedBy,
}: {
  answer: "confirmed" | "declined";
  describedBy?: string;
}) {
  // `data` is the submitted form, so only the pressed button says "…ando".
  const { pending, data } = useFormStatus();
  const sending = pending && data?.get("answer") === answer;
  const primary = answer === "confirmed";

  return (
    <Button
      type="submit"
      name="answer"
      value={answer}
      disabled={pending}
      aria-describedby={describedBy}
      variant={primary ? "default" : "outline"}
      className={cn("h-11 flex-1 text-[15px]", !primary && "bg-paper shadow-none")}
    >
      {sending ? labels[answer].pending : labels[answer].idle}
    </Button>
  );
}
