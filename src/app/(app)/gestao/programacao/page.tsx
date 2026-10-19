import { Suspense } from "react";
import type { Metadata } from "next";
import { EventCard } from "@/components/EventCard";
import { DaySection } from "@/components/EventDayList";
import { ReadinessBadgeChip } from "@/components/ReadinessBadges";
import { RestrictedNotice } from "@/components/RestrictedNotice";
import { getAccess } from "@/lib/auth";
import { groupByDay } from "@/lib/domain/calendar";
import { loadProgramList } from "@/lib/queries/programacao";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.nav.program} · ${t.app.name}` };

// Gestão · Programação: the next 8 weeks, each event with what its program
// still lacks. The title shows at once; access and the query stream in
// behind this page's own Suspense.
export default function ProgramListPage() {
  return (
    <>
      <h1 className="font-display text-[32px] leading-[38px] font-medium">{t.nav.program}</h1>
      <Suspense fallback={<p className="text-sm text-stone">{t.common.loading}</p>}>
        <ProgramList />
      </Suspense>
    </>
  );
}

async function ProgramList() {
  const access = await getAccess();
  if (!access.canManage) return <RestrictedNotice title={t.gestao.restrictedLeaders} />;

  const events = await loadProgramList(new Date());
  if (events.length === 0) {
    return (
      <p className="rounded-[12px] border border-hairline bg-paper p-4 text-[15px] leading-[22px] text-stone">
        {t.programEditor.listEmpty}
      </p>
    );
  }
  return (
    <div className="flex max-w-[640px] flex-col gap-4">
      <p className="-mt-2 text-[15px] leading-[22px] text-stone">{t.programEditor.listIntro}</p>
      {groupByDay(events).map((day) => (
        <DaySection key={day.day} day={day}>
          {day.events.map((event) => (
            <li key={event.id}>
              <EventCard
                event={event}
                href={`/gestao/programacao/${event.id}`}
                meId={access.personId}
                badges={
                  event.badges.length > 0 &&
                  event.badges.map((badge) => <ReadinessBadgeChip key={badge} badge={badge} />)
                }
              />
            </li>
          ))}
        </DaySection>
      ))}
    </div>
  );
}
