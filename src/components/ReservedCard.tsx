import { Lock, MapPin } from "lucide-react";
import { formatTimeRange } from "@/lib/domain/time";
import { t } from "@/i18n/pt-BR";

/**
 * "Reservado": a place taken by an event I can't see. Time and location only
 * (no title, category or people), on a quiet sunk card.
 */
export function ReservedCard({
  startsAt,
  endsAt,
  locationName,
}: {
  startsAt: Date;
  endsAt: Date;
  locationName: string | null;
}) {
  return (
    <article className="flex flex-col gap-1 rounded-lg border border-line bg-sunken p-4">
      <p className="tabular text-sm text-soft">
        {formatTimeRange(startsAt, endsAt)}
      </p>
      <h3 className="flex items-center gap-2 font-extrabold text-lg ">
        <Lock aria-hidden className="size-4 shrink-0 text-soft" />
        {t.calendar.reserved}
        <span className="sr-only">. {t.calendar.reservedHint}</span>
      </h3>
      {locationName && (
        <p className="flex items-center gap-1 text-sm text-soft">
          <MapPin aria-hidden className="size-4 shrink-0" />
          {locationName}
        </p>
      )}
    </article>
  );
}
