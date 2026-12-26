"use client";

import { useState } from "react";
import { AnswerButtons } from "@/components/AnswerButtons";
import { textLink } from "@/components/kit";
import { t } from "@/i18n/pt-BR";

/**
 * The answer of one of my escalas: the two buttons while it waits, and only
 * "Mudar a resposta" once I answered, so a yes is never undone by accident.
 */
export function ScheduleAnswer({
  eventId,
  assignmentId,
  answered,
  confirm,
  decline,
  describedBy,
}: {
  eventId: string;
  assignmentId?: string;
  answered: boolean;
  confirm: boolean;
  decline: boolean;
  describedBy?: string;
}) {
  const [open, setOpen] = useState(false);
  if (answered && !open)
    return (
      <button type="button" className={textLink} onClick={() => setOpen(true)}>
        {t.mySchedules.change}
      </button>
    );
  return (
    <AnswerButtons
      eventId={eventId}
      assignmentId={assignmentId}
      confirm={confirm}
      decline={decline}
      quiet={assignmentId !== undefined}
      describedBy={describedBy}
    />
  );
}
