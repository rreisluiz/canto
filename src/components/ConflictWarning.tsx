import { TriangleAlert } from "lucide-react";
import type { ConflictDay } from "@/lib/actions/events";
import { t } from "@/i18n/pt-BR";

/**
 * "Conflito de local": the dates whose place is already taken, and what
 * takes it (a title I can see, else "Reservado"). A warning, never a
 * block: the form's button becomes "Salvar mesmo assim".
 */
export function ConflictWarning({ days }: { days: ConflictDay[] }) {
  return (
    <div role="alert" className="flex flex-col gap-2 rounded-[8px] bg-amber-tint px-3 py-2.5">
      <p className="flex items-center gap-2 text-sm font-semibold text-amber">
        <TriangleAlert aria-hidden className="size-4 shrink-0" />
        {t.eventForm.conflictTitle}
      </p>
      <p className="text-sm text-ink">{t.eventForm.conflictIntro}</p>
      <ul className="flex flex-col gap-1 text-sm text-ink">
        {days.map((day) => (
          <li key={`${day.day}-${day.time}-${day.location}`}>
            <span className="font-medium first-letter:uppercase">{day.day}</span>,{" "}
            <span className="tabular">{day.time}</span> · {day.location}:{" "}
            {day.taken
              .map((taken) => `${taken.title ?? t.calendar.reserved} (${taken.time})`)
              .join(", ")}
          </li>
        ))}
      </ul>
    </div>
  );
}
