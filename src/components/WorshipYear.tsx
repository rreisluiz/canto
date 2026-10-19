import Link from "next/link";
import {
  CircleCheck,
  CircleX,
  FilePen,
  Minus,
  Music,
  UserRoundX,
  type LucideIcon,
} from "lucide-react";
import type { OverviewMonth, WorshipMark } from "@/lib/domain/schedule";
import { formatLocalDate, formatMonthName, weekdayAndDay } from "@/lib/domain/time";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

const marks: Record<WorshipMark, { icon: LucideIcon; className: string }> = {
  complete: { icon: CircleCheck, className: "bg-olive-tint text-olive" },
  missing_people: { icon: UserRoundX, className: "bg-amber-tint text-amber" },
  missing_songs: { icon: Music, className: "bg-amber-tint text-amber" },
  draft: { icon: FilePen, className: "bg-paper-sunk text-ink" },
  cancelled: { icon: CircleX, className: "bg-wine-tint text-wine" },
  none: { icon: Minus, className: "border border-dashed border-hairline text-stone" },
};

const ALL_MARKS = Object.keys(marks) as WorshipMark[];

/**
 * The Louvor year (Ano, Step 4.6), also the Mídia e Comunicação one (Step
 * 5.4, `legend` with its marks only): an overview, not a grid. Twelve month
 * blocks, each with one mark per Saturday (and per event on another day):
 * its day and an icon, the word on hover and focus and for screen readers
 * (never color alone): Completa, Falta gente, Falta música, Rascunho,
 * Cancelada, Sem celebração. A month's name opens its grid (Mês).
 */
export function WorshipYear<E>({
  months,
  today,
  monthHref,
  legend = ALL_MARKS,
}: {
  months: OverviewMonth<E>[];
  today: string;
  monthHref: (month: string) => string;
  /** The marks this year can show, for the legend. */
  legend?: readonly WorshipMark[];
}) {
  return (
    <div className="flex flex-col gap-4">
      <ul aria-hidden className="flex flex-wrap gap-x-4 gap-y-1 text-xs leading-4 font-medium text-stone">
        {legend.map((mark) => {
          const { icon: Icon } = marks[mark];
          return (
            <li key={mark} className="inline-flex items-center gap-1">
              <Icon className="size-3.5" />
              {t.louvor.marks[mark]}
            </li>
          );
        })}
      </ul>
      <ul className="stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {months.map((month) => {
          const current = month.month === today.slice(0, 7);
          return (
            <li key={month.month}>
              <article
                className={cn(
                  "flex h-full flex-col gap-3 rounded-[12px] border bg-paper p-4",
                  current ? "border-ink" : "border-hairline",
                )}
              >
                <h3 className="font-display text-lg leading-6 font-medium first-letter:uppercase">
                  <Link
                    href={monthHref(month.month)}
                    className="inline-flex min-h-11 items-center underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-brass"
                  >
                    {formatMonthName(month.month)}
                  </Link>
                </h3>
                <ul className="flex flex-wrap gap-1.5">
                  {month.days.map(({ day, mark }, i) => {
                    const { icon: Icon, className } = marks[mark];
                    const label = `${formatLocalDate(day)}: ${t.louvor.marks[mark]}`;
                    return (
                      <li key={`${day}-${i}`}>
                        <Link
                          href={monthHref(month.month)}
                          aria-label={label}
                          title={label}
                          className={cn(
                            "inline-flex size-11 flex-col items-center justify-center gap-0.5 rounded-[8px] text-xs leading-none font-semibold tabular focus-visible:outline-2 focus-visible:outline-brass",
                            className,
                            day === today && "ring-2 ring-ink",
                          )}
                        >
                          {weekdayAndDay(day).day}
                          <Icon aria-hidden className="size-3.5" />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </article>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
