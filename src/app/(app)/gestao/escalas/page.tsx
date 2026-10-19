import { Suspense } from "react";
import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { CopyWhatsAppButton } from "@/components/CopyWhatsAppButton";
import { Loading } from "@/components/Loading";
import { RestrictedNotice } from "@/components/RestrictedNotice";
import { ScheduleGrid, type GridSection, type SummaryRow } from "@/components/ScheduleGrid";
import { Button, buttonVariants } from "@/components/ui/button";
import { getAccess } from "@/lib/auth";
import { canEditMinistry } from "@/lib/domain/access";
import { currentOrNextCelebration } from "@/lib/domain/calendar";
import { ministryFullName } from "@/lib/domain/ministries";
import { buildMonthWhatsAppText, buildScheduleGrid } from "@/lib/domain/schedule";
import { formatMonthYear, isMonth, localDayKey, shiftMonth } from "@/lib/domain/time";
import { loadSchedule, monthRange, type ScheduleMinistry } from "@/lib/queries/schedule";
import { confirmUrl } from "@/lib/queries/share";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.nav.schedules} · ${t.app.name}` };

const { schedule, generalSchedules: copy } = t;
const iconLink =
  "inline-flex size-11 items-center justify-center rounded-[8px] border border-hairline bg-paper text-ink hover:bg-paper-sunk focus-visible:outline-2 focus-visible:outline-brass";
const secondary = cn(
  buttonVariants({ variant: "outline" }),
  "h-11 border-hairline bg-paper text-[15px] text-ink shadow-none hover:bg-paper-sunk",
);
const areaHref = { worship: "/gestao/louvor", media: "/gestao/midia" } as const;

// Escalas gerais (Step 4.7, mockup "Gestão · Escalas gerais"): the general
// ministries (no area) by month, with the same grid as Louvor. Each block
// is editable by its leaders and admin, read-only with the lock for other
// leaders. Louvor and Mídia are one read-only row each, linking to their
// area. Filters: Ministérios (default: the ones I lead; all for the admin)
// and "Incluir outros eventos" (events that need or use those ministries).
export default function GeneralSchedulesPage({ searchParams }: PageProps<"/gestao/escalas">) {
  return (
    <>
      <h1 className="font-display text-[32px] leading-[38px] font-medium">{t.nav.schedules}</h1>
      <Suspense fallback={<Loading />}>
        <GeneralSchedules searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function GeneralSchedules({
  searchParams,
}: Pick<PageProps<"/gestao/escalas">, "searchParams">) {
  const [access, params] = await Promise.all([getAccess(), searchParams]);
  if (!access.canManage) return <RestrictedNotice title={t.gestao.restrictedLeaders} />;

  const now = new Date();
  const today = localDayKey(now);
  const month = isMonth(params.mes) ? params.mes : today.slice(0, 7);
  const others = params.outros === "1";
  const asked = ([] as string[]).concat(params.ministerio ?? []);

  const { from, to } = monthRange(month);
  // The general ministries shown: the ones asked for in the URL, else the
  // ones I lead (all for the admin, or for a leader of no general one).
  const chooseFrom = (ministries: readonly ScheduleMinistry[]) => {
    const general = ministries.filter((m) => m.area === null);
    const mine = general.filter((m) => canEditMinistry(access, m.id));
    return general.filter((m) =>
      asked.length > 0
        ? asked.includes(m.id)
        : access.isAdmin || mine.length === 0 || mine.includes(m),
    );
  };
  // Columns: the celebrations, and with "outros" any event that needs or
  // uses the chosen ministries.
  const [result, url] = await Promise.all([
    loadSchedule(from, to, (event, assignments, ministries) => {
      if (event.isWorship) return true;
      if (!others) return false;
      const positions = new Set(chooseFrom(ministries).flatMap((m) => m.positions.map((p) => p.id)));
      return (
        event.items.some((i) => i.neededPositionId !== null && positions.has(i.neededPositionId)) ||
        assignments.some((a) => positions.has(a.positionId))
      );
    }),
    confirmUrl(),
  ]);
  const general = result.ministries.filter((m) => m.area === null);
  const chosen = chooseFrom(result.ministries);

  const accentId =
    currentOrNextCelebration(
      result.events.filter((e) => e.status === "scheduled"),
      now,
    )?.id ?? null;
  const gridOf = (ministry: ScheduleMinistry, warnings = true) =>
    buildScheduleGrid(
      result.events,
      ministry.positions,
      result.assignments,
      warnings ? result.options.unavailability : [],
      warnings ? result.options.busy : [],
    );
  const sections: GridSection[] = chosen.map((ministry) => ({
    ministryId: ministry.id,
    ministryName: ministry.name,
    editable: canEditMinistry(access, ministry.id),
    heading: true,
    rows: gridOf(ministry).rows,
  }));
  const columns = buildScheduleGrid(result.events, [], [], [], []).columns;
  const summaries: SummaryRow[] = result.ministries
    .filter((m) => m.area !== null)
    .map((ministry) => ({
      label: ministry.name,
      href: areaHref[ministry.area ?? "worship"],
      cells: columns.map((event) => {
        const serving = new Set(
          result.assignments
            .filter(
              (a) =>
                a.eventId === event.id && a.ministryId === ministry.id && a.status !== "declined",
            )
            .map((a) => a.personId),
        );
        return serving.size > 0 ? schedule.people(serving.size) : schedule.toDecide;
      }),
    }));

  const monthHref = (m: string) => {
    const next = new URLSearchParams({ mes: m });
    for (const id of asked) next.append("ministerio", id);
    if (others) next.set("outros", "1");
    return `/gestao/escalas?${next.toString()}`;
  };

  return (
    <>
      <p className="-mt-3 text-sm leading-5 text-stone">{copy.intro}</p>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Link href={monthHref(shiftMonth(month, -1))} aria-label={schedule.previousMonth} className={iconLink}>
            <ChevronLeft aria-hidden className="size-5" />
          </Link>
          <h2 className="min-w-44 text-center font-display text-xl leading-7 font-medium first-letter:uppercase">
            {formatMonthYear(month)}
          </h2>
          <Link href={monthHref(shiftMonth(month, 1))} aria-label={schedule.nextMonth} className={iconLink}>
            <ChevronRight aria-hidden className="size-5" />
          </Link>
        </div>
        <div className="flex flex-wrap gap-2">
          {chosen
            .filter((ministry) => canEditMinistry(access, ministry.id))
            .map((ministry) => (
              <CopyWhatsAppButton
                key={ministry.id}
                label={schedule.copyMinistryMonth(ministry.name)}
                text={buildMonthWhatsAppText(
                  schedule.whatsappTitle(ministryFullName(ministry), formatMonthYear(month)),
                  gridOf(ministry, false),
                  url,
                )}
              />
            ))}
        </div>
      </div>

      <Form
        action="/gestao/escalas"
        className="flex flex-col gap-3 rounded-[12px] border border-hairline bg-paper p-4"
      >
        <input type="hidden" name="mes" value={month} />
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm leading-5 font-medium">{copy.ministries}</legend>
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {general.map((ministry) => (
              <label key={ministry.id} className="inline-flex min-h-11 items-center gap-2 text-[15px]">
                <input
                  type="checkbox"
                  name="ministerio"
                  value={ministry.id}
                  defaultChecked={chosen.includes(ministry)}
                  className="size-[18px] accent-[var(--ink)]"
                />
                {ministry.name}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex min-h-11 items-center gap-2 text-[15px]">
            <input
              type="checkbox"
              name="outros"
              value="1"
              defaultChecked={others}
              className="size-[18px] accent-[var(--ink)]"
            />
            {copy.includeOthers}
          </label>
          <Button type="submit" variant="outline" className={secondary}>
            {t.people.filter}
          </Button>
        </div>
      </Form>

      {columns.length === 0 ? (
        <p className="rounded-[12px] border border-hairline bg-paper p-4 text-[15px] leading-[22px] text-stone">
          {schedule.noEventsAll}
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          <ScheduleGrid
            columns={columns}
            sections={sections}
            summaries={summaries}
            assignments={result.assignments}
            accentId={accentId}
            options={result.options}
            canRegister={access.editsPeople}
            meId={access.personId}
            now={now}
            eventHrefPrefix="/gestao/programacao/"
          />
          <p className="text-xs leading-4 text-stone">{schedule.legend}</p>
        </div>
      )}
    </>
  );
}
