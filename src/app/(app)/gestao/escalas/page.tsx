import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { AskConfirmation } from "@/components/AskConfirmation";
import { CopyWhatsAppButton } from "@/components/CopyWhatsAppButton";
import { Empty, PageHead, textLink } from "@/components/kit";
import { Loading } from "@/components/Loading";
import { ManageGate } from "@/components/ManageGate";
import { ScheduleGrid, type GridSection } from "@/components/ScheduleGrid";
import { TeamSelect } from "@/components/TeamSelect";
import { getAccess } from "@/lib/auth";
import { canEditMinistry } from "@/lib/domain/access";
import { currentOrNextCelebration } from "@/lib/domain/calendar";
import { ministryFullName } from "@/lib/domain/ministries";
import { joinNames } from "@/lib/domain/people";
import { buildMonthWhatsAppText, buildScheduleGrid } from "@/lib/domain/schedule";
import { formatMonthYear, isMonth, localDayKey, shiftMonth } from "@/lib/domain/time";
import { loadAskEvents } from "@/lib/queries/confirmation";
import { loadSchedule, monthRange, type ScheduleMinistry } from "@/lib/queries/schedule";
import { confirmUrl } from "@/lib/queries/share";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.nav.schedules} · ${t.app.name}` };

const { schedule } = t;
const UPCOMING = 5;
const DAY = 86_400_000;

// Gestão · Escalas: every team on one screen (docs/PRODUCT.md, "whoever
// plans sees the whole Saturday"). Without ?mes= it shows the coming
// Saturdays; ‹ › walk by month. ?equipe= is "Minha equipe", first and open
// for editing; ?outros=1 adds rehearsals and other events.
export default function SchedulesPage({ searchParams }: PageProps<"/gestao/escalas">) {
  return (
    <Suspense fallback={<Loading />}>
      <ManageGate area="schedules">
        <Schedules searchParams={searchParams} />
      </ManageGate>
    </Suspense>
  );
}

async function Schedules({ searchParams }: Pick<PageProps<"/gestao/escalas">, "searchParams">) {
  const [access, params] = await Promise.all([getAccess(), searchParams]);
  const now = new Date();
  const month = isMonth(params.mes) ? params.mes : null;
  const others = params.outros === "1";
  const today = localDayKey(now);
  const { from, to } = month
    ? monthRange(month)
    : { from: new Date(now.getTime() - DAY / 2), to: new Date(now.getTime() + 70 * DAY) };
  let kept = 0;
  const [data, url] = await Promise.all([
    loadSchedule(from, to, (event) => {
      if (!event.isWorship && !others) return false;
      if (month) return true;
      return event.endsAt > now && kept++ < UPCOMING;
    }),
    confirmUrl(),
  ]);

  const editable = data.ministries.filter((m) => canEditMinistry(access, m.id));
  // The team in the URL, else the first one I lead; the admin starts with all.
  const team =
    editable.find((m) => m.id === params.equipe) ??
    (access.leads.length > 0
      ? editable.find((m) => access.leads.includes(m.id))
      : editable.length < data.ministries.length
        ? editable[0]
        : undefined) ??
    null;
  const isMain = (m: ScheduleMinistry) =>
    m.area !== null || m.id === team?.id || m.positions.some((p) => data.sermonPositionIds.has(p.id));
  const order = [
    ...data.ministries.filter((m) => m.id === team?.id),
    ...data.ministries.filter((m) => m.id !== team?.id && canEditMinistry(access, m.id) && !access.isAdmin),
    ...data.ministries.filter(
      (m) => m.id !== team?.id && (access.isAdmin || !canEditMinistry(access, m.id)),
    ),
  ];
  const gridOf = (ministry: ScheduleMinistry, warnings: boolean) =>
    buildScheduleGrid(
      data.events,
      ministry.positions,
      data.assignments,
      warnings ? data.options.unavailability : [],
      warnings ? data.options.busy : [],
    );
  const sections: GridSection[] = order.map((ministry) => {
    const mine = canEditMinistry(access, ministry.id);
    return {
      ministryId: ministry.id,
      ministryName: ministry.name,
      editable: mine,
      folded: team !== null && !isMain(ministry) && !(mine && !access.isAdmin),
      songs: ministry.area === "worship",
      rows: gridOf(ministry, mine).rows,
    };
  });

  const href = (patch: { mes?: string | null; outros?: boolean }) => {
    const next = new URLSearchParams();
    const mes = patch.mes === undefined ? month : patch.mes;
    if (mes) next.set("mes", mes);
    if (team && params.equipe) next.set("equipe", team.id);
    if (patch.outros ?? others) next.set("outros", "1");
    return next.size > 0 ? `/gestao/escalas?${next}` : "/gestao/escalas";
  };
  const shownMonth = month ?? today.slice(0, 7);
  const shared = team ?? editable[0];

  return (
    <>
      <PageHead title={schedule.title}>
        {editable.length > 1 && (
          <TeamSelect
            value={team?.id ?? ""}
            teams={editable.map((m) => ({ id: m.id, name: m.name }))}
            allowAll={access.isAdmin && access.leads.length === 0}
          />
        )}
        {shared && data.events.length > 0 && (
          <CopyWhatsAppButton
            label={month ? schedule.copyMonth : schedule.copyUpcoming}
            text={buildMonthWhatsAppText(
              schedule.whatsappTitle(
                ministryFullName(shared),
                month ? formatMonthYear(month) : schedule.upcoming,
              ),
              gridOf(shared, false),
              url,
            )}
          />
        )}
        {shared && (
          <AskConfirmation
            key={shared.id}
            ministry={{ id: shared.id, name: shared.name }}
            events={await loadAskEvents(data, shared.id, now)}
          />
        )}
      </PageHead>
      <p className="max-w-[62ch]">
        {team
          ? schedule.intro(joinNames(order.filter((m) => isMain(m) && m.id !== team.id).map((m) => m.name)))
          : schedule.introAdmin}
      </p>
      <nav aria-label={schedule.month} className="mt-3 mb-6 flex flex-wrap items-center gap-x-6">
        <span className="flex items-center gap-1">
          <Link
            href={href({ mes: shiftMonth(shownMonth, month ? -1 : 0) })}
            aria-label={schedule.previousMonth}
            className="grid size-12 place-items-center rounded-md text-primary hover:bg-sunken"
          >
            <ChevronLeft aria-hidden />
          </Link>
          <span className="min-w-44 text-center font-extrabold first-letter:uppercase">
            {month ? formatMonthYear(month) : schedule.upcomingTitle}
          </span>
          <Link
            href={href({ mes: shiftMonth(shownMonth, 1) })}
            aria-label={schedule.nextMonth}
            className="grid size-12 place-items-center rounded-md text-primary hover:bg-sunken"
          >
            <ChevronRight aria-hidden />
          </Link>
        </span>
        {month && (
          <Link href={href({ mes: null })} className={textLink}>
            {schedule.backToUpcoming}
          </Link>
        )}
        <Link href={href({ outros: !others })} className={textLink}>
          {others ? schedule.onlyCelebrations : schedule.otherEvents}
        </Link>
      </nav>
      {data.events.length === 0 ? (
        <Empty>{schedule.noEvents}</Empty>
      ) : (
        <ScheduleGrid
          key={`${shownMonth}|${others}`}
          columns={data.events}
          sections={sections}
          assignments={data.assignments}
          firstId={
            currentOrNextCelebration(
              data.events.filter((e) => e.status === "scheduled"),
              now,
            )?.id ?? null
          }
          options={data.options}
          canRegister={access.editsPeople}
          meId={access.personId}
          eventHrefPrefix="/gestao/sabado/"
        />
      )}
    </>
  );
}
