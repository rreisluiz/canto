import { FilePen, Lightbulb } from "lucide-react";
import { BigDay, Mark } from "@/components/kit";
import { cantoOf } from "@/lib/domain/canto";
import { dayContext } from "@/lib/domain/highlights";
import type { DayPoint } from "@/lib/domain/readiness";
import { formatDateLong, formatTimeRange } from "@/lib/domain/time";
import type { ProgramEditorData } from "@/lib/queries/programacao";
import { t } from "@/i18n/pt-BR";

const copy = t.saturday;

/** "Contexto do dia" with the series, from the editor's data. */
export const contextOf = (data: ProgramEditorData) => dayContext(data.lines.highlights);

/** The day, huge; its theme; the Canto; and where it stands. */
export function SaturdayHead({
  data,
  points,
  children,
}: {
  data: ProgramEditorData;
  points: DayPoint[];
  children?: React.ReactNode;
}) {
  const { event, lines } = data;
  const canto = event.isWorship ? cantoOf(event.startsAt) : null;
  const open = points.filter((point) => !point.ok).length;
  const cancelled = event.status === "cancelled";
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
      <div className="flex min-w-0 flex-wrap items-end gap-x-8 gap-y-4">
        <BigDay date={event.startsAt} s={82} S={112} />
        <div className="min-w-0 max-w-[24ch] sm:max-w-none">
          {event.isWorship ? (
            <h1 className="nm" style={{ "--s": 33, "--S": 48 } as React.CSSProperties}>
              <span className="sr-only">{formatDateLong(event.startsAt)}: </span>
              {lines.theme ?? t.kit.openTheme}
            </h1>
          ) : (
            <h1 className="text-title font-extrabold tracking-tight text-balance">{event.title}</h1>
          )}
          <p className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1">
            {canto && <span className="font-display text-sm text-gold-text">{t.kit.canto(canto)}</span>}
            <span className="text-sm text-soft">
              {formatTimeRange(event.startsAt, event.endsAt)}
              {event.locationName && `, ${event.locationName}`}
            </span>
            {cancelled ? (
              <Mark tone="danger">
                {t.event.cancelled}
                {event.cancelReason && `: ${event.cancelReason}`}
              </Mark>
            ) : event.proposed ? (
              <Mark tone="gold" icon={Lightbulb}>
                {copy.proposed}
              </Mark>
            ) : event.publishedAt ? (
              open > 0 ? (
                <Mark tone="warn">{copy.publishedMissing(open)}</Mark>
              ) : (
                <Mark tone="ok">{copy.published}</Mark>
              )
            ) : (
              <Mark tone="warn" icon={FilePen}>
                {open > 0 ? copy.draftMissing(open) : copy.draft}
              </Mark>
            )}
          </p>
        </div>
      </div>
      {children && <div className="flex flex-wrap items-center gap-3">{children}</div>}
    </header>
  );
}
