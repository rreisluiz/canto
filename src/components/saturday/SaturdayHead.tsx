import { BigDay } from "@/components/kit";
import { cantoOf } from "@/lib/domain/canto";
import { dayContext } from "@/lib/domain/highlights";
import { formatDateLong, formatTimeRange } from "@/lib/domain/time";
import type { ProgramEditorData } from "@/lib/queries/programacao";
import { t } from "@/i18n/pt-BR";

/** "Contexto do dia" with the series, from the editor's data. */
export const contextOf = (data: ProgramEditorData) => dayContext(data.lines.highlights);

/** The day, huge; its theme; the Canto. Where it stands is the `ProgramState` under it. */
export function SaturdayHead({
  data,
  children,
}: {
  data: ProgramEditorData;
  children?: React.ReactNode;
}) {
  const { event, lines } = data;
  const canto = event.isWorship ? cantoOf(event.startsAt) : null;
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
      <div className="flex min-w-0 items-start gap-x-5 sm:items-end sm:gap-x-8">
        <BigDay date={event.startsAt} s={82} S={112} />
        <div className="min-w-0 pt-2 sm:pt-0">
          {event.isWorship ? (
            <h1 className="nm" style={{ "--s": 31, "--S": 48 } as React.CSSProperties}>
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
          </p>
        </div>
      </div>
      {children && <div className="flex flex-wrap items-center gap-3 max-sm:grid max-sm:w-full max-sm:grid-cols-2 max-sm:items-stretch max-sm:gap-2.5 max-sm:[&>:is(a,button)]:h-full max-sm:[&>:is(a,button)]:px-2.5 max-sm:[&>:is(a,button)]:text-sm max-sm:[&>:is(a,button)]:leading-tight max-sm:[&>:is(a,button)]:whitespace-normal">
          {children}
        </div>}
    </header>
  );
}
