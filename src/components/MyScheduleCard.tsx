import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { AnswerButtons } from "@/components/AnswerButtons";
import { AssignmentLine } from "@/components/AssignmentLine";
import { EventCard } from "@/components/EventCard";
import { MinistryGuidelines } from "@/components/MinistryGuidelines";
import { AssignmentStatusBadge } from "@/components/StatusBadge";
import {
  answerOptions,
  canAnswer,
  groupTeamByMinistry,
  inTeamOrder,
} from "@/lib/domain/assignments";
import type { MyScheduleEvent } from "@/lib/queries/my-schedule";
import { t } from "@/i18n/pt-BR";

/**
 * One event of "Minhas escalas": the event card with each of my positions and
 * its status. While the event takes answers (`canAnswer`), Confirmar /
 * Recusar for all of them, "Responder por função" (one pair per position,
 * collapsed) when there are several, and my ministries' Orientações; past and
 * cancelled events show the positions only. Celebrations link to their page.
 */
export function MyScheduleCard({ event, now }: { event: MyScheduleEvent; now: Date }) {
  const mine = inTeamOrder(event.mine);
  const answerable = canAnswer(event, now);
  const linesId = `minhas-funcoes-${event.id}`;

  return (
    <EventCard event={event} meId={mine[0]?.personId}>
      <div className="mt-2 flex flex-col gap-3 border-t border-hairline pt-3">
        <ul id={linesId} className="flex flex-col gap-2">
          {mine.map((a) => (
            <li key={a.id} className="flex items-start justify-between gap-2 text-sm leading-5">
              <span>
                <AssignmentLine assignment={a} />
              </span>
              <AssignmentStatusBadge status={a.status} />
            </li>
          ))}
        </ul>

        {answerable && (
          <>
            <AnswerButtons
              eventId={event.id}
              describedBy={linesId}
              {...answerOptions(mine.map((a) => a.status))}
            />
            {mine.length > 1 && (
              <details className="text-sm leading-5">
                <summary className="flex min-h-11 cursor-pointer items-center font-medium focus-visible:outline-2 focus-visible:outline-brass">
                  {t.mySchedules.answerEach}
                </summary>
                <ul className="flex flex-col gap-4 pb-1">
                  {mine.map((a) => (
                    <li key={a.id} className="flex flex-col gap-2">
                      <p className="flex items-start justify-between gap-2">
                        <span id={`funcao-${a.id}`}>
                          <AssignmentLine assignment={a} />
                        </span>
                        <AssignmentStatusBadge status={a.status} />
                      </p>
                      <AnswerButtons
                        eventId={event.id}
                        assignmentId={a.id}
                        quiet
                        describedBy={`funcao-${a.id}`}
                        {...answerOptions([a.status])}
                      />
                    </li>
                  ))}
                </ul>
              </details>
            )}
            <MinistryGuidelines
              ministries={groupTeamByMinistry(event.mine).map((group) => group.ministry)}
            />
          </>
        )}

        {event.isWorship && (
          <Link
            href={`/celebracoes/${event.id}`}
            className="-mb-2 inline-flex min-h-11 items-center gap-1 self-start text-sm font-medium text-ink hover:underline hover:underline-offset-4 focus-visible:outline-2 focus-visible:outline-brass"
          >
            {t.mySchedules.seeProgram}
            <ChevronRight aria-hidden className="size-4" />
          </Link>
        )}
      </div>
    </EventCard>
  );
}
