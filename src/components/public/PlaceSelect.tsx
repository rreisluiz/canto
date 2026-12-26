"use client";

import { useId } from "react";
import { useRouter } from "next/navigation";
import { fieldClass } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

/** "Espaço": filters the Agenda, in the address (?local=). */
export function PlaceSelect({
  places,
  value,
}: {
  places: { id: string; name: string }[];
  value: string | null;
}) {
  const id = useId();
  const router = useRouter();
  return (
    <div className="flex items-center gap-3">
      <label htmlFor={id} className="font-bold">
        {t.agenda.place}
      </label>
      <select
        id={id}
        value={value ?? ""}
        onChange={(e) =>
          router.push(e.target.value ? `/agenda?local=${e.target.value}` : "/agenda", {
            scroll: false,
          })
        }
        className={cn(fieldClass, "w-auto")}
      >
        <option value="">{t.agenda.allPlaces}</option>
        {places.map((place) => (
          <option key={place.id} value={place.id}>
            {place.name}
          </option>
        ))}
      </select>
    </div>
  );
}
