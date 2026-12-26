"use client";

import { ErrorText } from "@/components/kit";
import { Sheet } from "@/components/Sheet";
import { useAction } from "@/components/useAction";
import { Button } from "@/components/ui/button";
import { setProgramTimes } from "@/lib/actions/program";
import type { FlowRow, TimeFlow } from "@/lib/domain/program";
import { formatTime } from "@/lib/domain/time";
import { t } from "@/i18n/pt-BR";

const copy = t.board.times;

const what = (row: FlowRow) =>
  row.moved > 0
    ? copy.later(row.moved)
    : row.moved < 0
      ? copy.earlier(-row.moved)
      : row.fixedTime
        ? t.saturday.fixedTime
        : copy.same;

/** "Mudar os horários?": before and after, side by side; nothing moves without a yes. */
export function TimesSheet({
  eventId,
  sentence,
  flow,
  onClose,
}: {
  eventId: string;
  sentence: string;
  flow: TimeFlow;
  onClose: () => void;
}) {
  const { pending, error, run } = useAction();
  // From the first item that moves on: the ones before it say nothing new.
  const first = Math.max(0, flow.rows.findIndex((row) => row.moved !== 0) - 1);
  return (
    <Sheet open onClose={onClose} side="ask" title={copy.title} className="w-[min(94vw,620px)]">
      <p className="mb-4">
        {sentence} {copy.follow}
      </p>
      <table className="w-full text-left">
        <thead className="text-sm text-soft">
          <tr>
            <th scope="col" className="pb-2 font-medium">
              {copy.item}
            </th>
            <th scope="col" className="pb-2 font-medium">
              {copy.before}
            </th>
            <th scope="col" className="pb-2 font-medium">
              {copy.after}
            </th>
            <th scope="col" className="pb-2">
              <span className="sr-only">{copy.after}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {flow.rows.slice(first).map((row) => (
            <tr key={row.id} className="border-t border-line align-top">
              <th scope="row" className="py-2.5 pr-3 font-bold">
                {row.title}
              </th>
              <td className="tabular py-2.5 pr-3 text-soft">{formatTime(row.before)}</td>
              <td className="tabular py-2.5 pr-3 font-bold">{formatTime(row.startsAt)}</td>
              <td className="py-2.5 text-sm">{what(row)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {flow.squeezed.map((one) => (
        <p key={one.title} className="mt-4 rounded-lg bg-papyrus px-4 py-3">
          {copy.squeezed(one.title, one.minutes, one.before)}
        </p>
      ))}
      {error && (
        <div className="mt-4">
          <ErrorText>{error}</ErrorText>
        </div>
      )}
      <div className="mt-6 flex flex-wrap gap-3">
        <Button
          type="button"
          disabled={pending}
          onClick={() =>
            run(async () => {
              const answer = await setProgramTimes({
                eventId,
                times: flow.rows.map(({ id, startsAt, endsAt }) => ({ id, startsAt, endsAt })),
              });
              return answer.status === "error" ? answer.message : null;
            }, onClose)
          }
        >
          {pending ? t.kit.saving : copy.apply}
        </Button>
        <Button type="button" variant="outline" onClick={onClose}>
          {copy.keep}
        </Button>
      </div>
    </Sheet>
  );
}
