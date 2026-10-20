import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { formatMonthYear, shiftMonth } from "@/lib/domain/time";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

/** A square ‹ › link (44 px). */
export const iconLink =
  "inline-flex size-11 items-center justify-center rounded-[8px] border border-hairline bg-paper text-ink hover:bg-paper-sunk focus-visible:outline-2 focus-visible:outline-brass";

/**
 * An area's tabs as links (`?aba=`), so the server renders each one and
 * back / refresh keep it: Louvor (Escalas, Músicas por sábado, Repertório,
 * Equipe), Mídia e Comunicação (Escalas, Avisos, Equipe). The active one
 * has an ink underline.
 */
export function AreaTabs<T extends string>({
  label,
  tabs,
  current,
  href,
  names,
}: {
  label: string;
  tabs: readonly T[];
  current: T;
  href: (tab: T) => string;
  names: Record<T, string>;
}) {
  return (
    <nav aria-label={label} className="-mt-2 flex gap-1 overflow-x-auto border-b border-hairline">
      {tabs.map((tab) => (
        <Link
          key={tab}
          href={href(tab)}
          aria-current={tab === current ? "page" : undefined}
          className={cn(
            "flex min-h-11 shrink-0 items-center px-4 text-sm whitespace-nowrap transition-[box-shadow,color] duration-200 ease-soft focus-visible:outline-2 focus-visible:outline-brass",
            tab === current
              ? "font-semibold text-ink shadow-[inset_0_-2px_0_var(--ink)]"
              : "font-medium text-stone hover:text-ink",
          )}
        >
          {names[tab]}
        </Link>
      ))}
    </nav>
  );
}

/** ‹ outubro de 2026 › for the month grids (`month` is "2026-10"). */
export function MonthNav({ month, href }: { month: string; href: (month: string) => string }) {
  return (
    <div className="flex items-center gap-2">
      <Link href={href(shiftMonth(month, -1))} aria-label={t.schedule.previousMonth} className={iconLink}>
        <ChevronLeft aria-hidden className="size-5" />
      </Link>
      <h2 className="min-w-44 text-center font-display text-xl leading-7 font-medium first-letter:uppercase">
        {formatMonthYear(month)}
      </h2>
      <Link href={href(shiftMonth(month, 1))} aria-label={t.schedule.nextMonth} className={iconLink}>
        <ChevronRight aria-hidden className="size-5" />
      </Link>
    </div>
  );
}

/** ‹ 2027 › for the year overviews. */
export function YearNav({ year, href }: { year: number; href: (year: number) => string }) {
  return (
    <div className="flex items-center gap-2">
      <Link href={href(year - 1)} aria-label={t.year.previous} className={iconLink}>
        <ChevronLeft aria-hidden className="size-5" />
      </Link>
      <h2 className="min-w-20 text-center font-display text-xl leading-7 font-medium tabular">{year}</h2>
      <Link href={href(year + 1)} aria-label={t.year.next} className={iconLink}>
        <ChevronRight aria-hidden className="size-5" />
      </Link>
    </div>
  );
}
