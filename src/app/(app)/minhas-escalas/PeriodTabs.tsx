"use client";

import { useSearchParams } from "next/navigation";
import { SegmentedLinks } from "@/components/SegmentedLinks";
import { t } from "@/i18n/pt-BR";

/**
 * "Próximas | Anteriores". Reads the URL in the browser, so the active tab
 * changes at once on a click while the list loads.
 */
export function PeriodTabs() {
  return <Tabs past={useSearchParams().get("anteriores") === "1"} />;
}

/** Before the URL is known (first page load): the same links, none active. */
export function PeriodTabsFallback() {
  return <Tabs past={null} />;
}

function Tabs({ past }: { past: boolean | null }) {
  return (
    <SegmentedLinks
      label={t.mySchedules.periodLabel}
      items={[
        { href: "/minhas-escalas", label: t.mySchedules.upcoming, active: past === false },
        { href: "/minhas-escalas?anteriores=1", label: t.mySchedules.past, active: past === true },
      ]}
    />
  );
}
