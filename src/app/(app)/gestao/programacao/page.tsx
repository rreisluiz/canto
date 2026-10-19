import { Suspense } from "react";
import type { Metadata } from "next";
import { EventCard } from "@/components/EventCard";
import { DaySection } from "@/components/EventDayList";
import { ReadinessBadgeChip } from "@/components/ReadinessBadges";
import { RestrictedNotice } from "@/components/RestrictedNotice";
import { Loading } from "@/components/Loading";
import { StatusMessage } from "@/components/StatusMessage";
import { getAccess } from "@/lib/auth";
import { groupByDay } from "@/lib/domain/calendar";
import { canDeleteEvent, mayDelete } from "@/lib/domain/deletion";
import { loadProgramList } from "@/lib/queries/programacao";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.nav.program} · ${t.app.name}` };

// Gestão · Programação: the next 8 weeks, each event with what its program
// still lacks. The title shows at once; access and the query stream in
// behind this page's own Suspense.
export default function ProgramListPage({ searchParams }: PageProps<"/gestao/programacao">) {
  return (
    <>
      <h1 className="font-display text-[32px] leading-[38px] font-medium">{t.nav.program}</h1>
      <Suspense fallback={<Loading />}>
        <ProgramList searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function ProgramList({ searchParams }: Pick<PageProps<"/gestao/programacao">, "searchParams">) {
  const [access, params] = await Promise.all([getAccess(), searchParams]);
  if (!access.canManage) return <RestrictedNotice title={t.gestao.restrictedLeaders} />;

  const now = new Date();
  const events = await loadProgramList(now);
  if (events.length === 0) {
    return (
      <>
        <StatusMessage params={params} />
        <p className="rounded-[12px] border border-hairline bg-paper p-4 text-[15px] leading-[22px] text-stone">
          {t.programEditor.listEmpty}
        </p>
      </>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <StatusMessage params={params} />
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
                actions={
                  mayDelete(canDeleteEvent(access, event, event.answeredCount, now))
                    ? {
                        programHref: null,
                        editHref: null,
                        cancelHref: null,
                        deleteHref: `/calendario/${event.id}/excluir?voltar=${encodeURIComponent("/gestao/programacao")}`,
                      }
                    : undefined
                }
              />
            </li>
          ))}
        </DaySection>
      ))}
    </div>
  );
}
