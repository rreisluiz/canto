"use client";

import { useSearchParams } from "next/navigation";
import { SegmentedLinks } from "@/components/SegmentedLinks";
import { t } from "@/i18n/pt-BR";

/**
 * "Todos | Só os meus". Reads the URL in the browser, so the active option
 * changes at once on a click while the events load.
 */
export function CalendarFilter() {
  return <Filter onlyMine={useSearchParams().get("meus") === "1"} />;
}

/** Before the URL is known (first page load): the same links, none active. */
export function CalendarFilterFallback() {
  return <Filter onlyMine={null} />;
}

function Filter({ onlyMine }: { onlyMine: boolean | null }) {
  return (
    <SegmentedLinks
      label={t.calendar.filterLabel}
      items={[
        { href: "/calendario", label: t.calendar.all, active: onlyMine === false },
        { href: "/calendario?meus=1", label: t.calendar.mine, active: onlyMine === true },
      ]}
    />
  );
}
