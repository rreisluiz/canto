import { X } from "lucide-react";
import { AssignmentLine } from "@/components/AssignmentLine";
import { Disclosure } from "@/components/Disclosure";
import { themeOf } from "@/components/EventRow";
import { AnswerMark, atTime, BigDay, dayParts, LinkButton, Mark } from "@/components/kit";
import { ScheduleAnswer } from "@/components/ScheduleAnswer";
import { answerOptions, canAnswer, combinedStatus, inTeamOrder } from "@/lib/domain/assignments";
import { joinNames } from "@/lib/domain/people";
import type { MyScheduleEvent } from "@/lib/queries/my-schedule";
import { t } from "@/i18n/pt-BR";

const copy = t.mySchedules;

/**
 * One event of "Minhas escalas": the day, the theme (or the event), my
 * positions, and my answer. While it takes answers (`canAnswer`), Confirmar
 * and Não posso for all of them, and one answer per position when there are
 * several. Past and cancelled events only say how it was.
 */
export function MyScheduleCard({ event, now }: { event: MyScheduleEvent; now: Date }) {
  const mine = inTeamOrder(event.mine);
  const status = combinedStatus(mine.map((a) => a.status));
  const answerable = canAnswer(event, now);
  const cancelled = event.status === "cancelled";
  const theme = themeOf(event);
  const id = `minha-escala-${event.id}`;
  return (
    <article className="flex gap-6 py-7 sm:gap-10">
      <BigDay
        date={event.startsAt}
        s={70}
        S={88}
        caption={`${dayParts.weekday(event.startsAt)}, ${dayParts.month(event.startsAt)}`}
        className={cancelled ? "w-[104px] text-soft" : "w-[104px]"}
        captionClassName="text-ink"
      />
      <div className="min-w-0 flex-1">
        <h2
          className={
            theme && !cancelled
              ? "font-display text-[1.875rem] leading-tight"
              : "text-section font-extrabold"
          }
        >
          {theme && !cancelled ? theme : event.title}
        </h2>
        <p id={id} className="font-bold">
          {joinNames([...new Set(mine.map((a) => a.position.name))])}, {atTime(event.startsAt)}
        </p>
        <div className="mt-2">
          {cancelled ? (
            <Mark tone="danger" icon={X}>
              {[t.event.cancelled, event.cancelReason].filter(Boolean).join(": ")}
            </Mark>
          ) : (
            status !== "pending" && (
              <Mark
                tone={status === "confirmed" ? "ok" : "danger"}
                icon={status === "confirmed" ? undefined : X}
              >
                {status === "confirmed" ? copy.youConfirmed : copy.youDeclined}
              </Mark>
            )
          )}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
          {status !== "pending" || !answerable ? (
            <LinkButton
              href={event.isWorship ? `/celebracoes/${event.id}` : `/calendario/${event.id}`}
            >
              {event.isWorship ? copy.seeCelebration : copy.seeEvent}
            </LinkButton>
          ) : null}
          {answerable && (
            <ScheduleAnswer
              key={status}
              eventId={event.id}
              answered={status !== "pending"}
              describedBy={id}
              {...answerOptions(mine.map((a) => a.status))}
            />
          )}
        </div>
        {answerable && mine.length > 1 && (
          <Disclosure className="mt-2 text-sm" summary={copy.answerEach}>
            <ul className="[&>li]:border-t [&>li]:border-line">
              {mine.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                  <span id={`funcao-${a.id}`} className="min-w-0 flex-1 basis-40">
                    <AssignmentLine assignment={a} />
                  </span>
                  <AnswerMark status={a.status} />
                  <ScheduleAnswer
                    key={a.status}
                    eventId={event.id}
                    assignmentId={a.id}
                    answered={a.status !== "pending"}
                    describedBy={`funcao-${a.id}`}
                    {...answerOptions([a.status])}
                  />
                </li>
              ))}
            </ul>
          </Disclosure>
        )}
      </div>
    </article>
  );
}
