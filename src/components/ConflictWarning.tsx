import { TriangleAlert } from "lucide-react";
import type { ConflictDay } from "@/lib/actions/events";
import { t } from "@/i18n/pt-BR";

/**
 * "Conflito de local": the dates whose place is already taken, and what
 * takes it (a title I can see, else "Reservado"). A warning, never a
 * block: the form's button becomes "Guardar mesmo assim".
 */
export function ConflictWarning({
  days,
  title = t.eventForm.conflictTitle,
  intro = t.eventForm.conflictIntro,
}: {
  days: ConflictDay[];
  title?: string;
  intro?: string | null;
}) {
  return (
    <div role="alert" className="flex flex-col gap-2 rounded-lg bg-warn-tint px-4 py-3">
      <p className="flex items-center gap-2 font-bold text-ink">
        <TriangleAlert aria-hidden className="size-5 shrink-0 text-warn" />
        {title}
      </p>
      {intro && <p className="text-sm text-ink">{intro}</p>}
      <ul className="flex flex-col gap-1 text-sm text-ink">
        {days.map((day) => (
          <li key={`${day.day}-${day.time}-${day.location}`}>
            <span className="font-medium first-letter:uppercase">{day.day}</span>,{" "}
            {day.time}, {day.location}:{" "}
            {day.taken
              .map((taken) => `${taken.title ?? t.calendar.reserved} (${taken.time})`)
              .join(", ")}
          </li>
        ))}
      </ul>
    </div>
  );
}
