import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Pencil, Plus, Search } from "lucide-react";
import { AgendaPanels, PanelButton, type PanelData } from "@/components/agenda/AgendaPanels";
import {
  AgendaListView,
  AgendaMonthView,
  AgendaWeekView,
  AgendaYearView,
} from "@/components/agenda/AgendaViews";
import { LinkButton, Segments } from "@/components/kit";
import { Loading } from "@/components/Loading";
import { PrintButton } from "@/components/PrintButton";
import { StatusMessage } from "@/components/StatusMessage";
import { getAccess, requirePerson } from "@/lib/auth";
import { monthWeeks, proposalsWithConflicts } from "@/lib/domain/agenda-lines";
import { weekDays, weekStartOf } from "@/lib/domain/calendar";
import {
  addLocalDays,
  formatLocalDateRange,
  formatMonthName,
  isLocalDate,
  isMonth,
  localDayKey,
  shiftMonth,
} from "@/lib/domain/time";
import type { LocalDate } from "@/lib/domain/types";
import { loadAgenda, loadLeaders } from "@/lib/queries/agenda-lines";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.nav.calendar} · ${t.app.name}` };

type Props = Pick<PageProps<"/calendario">, "searchParams">;
type View = "lista" | "semana" | "mes" | "ano";
const copy = t.agendaApp;

// One Agenda for everyone, in four views: Lista (`?mes=2026-10`), Semana
// (`?vista=semana&semana=<Sunday>`), Mês and Ano. Who plans (leaders, or who
// was given the area Agenda) also adds, proposes and publishes. What each
// one sees comes from RLS; the rest shows as "Reservado".
export default function AgendaPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <Agenda searchParams={searchParams} />
    </Suspense>
  );
}

const lastOfMonth = (month: string) => addLocalDays(`${shiftMonth(month, 1)}-01`, -1);

async function Agenda({ searchParams }: Props) {
  const [person, access, params] = await Promise.all([requirePerson(), getAccess(), searchParams]);
  const today = localDayKey(new Date());
  const thisMonth = today.slice(0, 7);
  const view: View =
    params.vista === "semana" || params.vista === "mes" || params.vista === "ano"
      ? params.vista
      : "lista";
  const month = isMonth(params.mes) ? params.mes : thisMonth;
  const week = weekStartOf(
    typeof params.semana === "string" && isLocalDate(params.semana) ? params.semana : today,
  );
  const asked = typeof params.ano === "string" && /^20\d\d$/.test(params.ano) ? params.ano : null;
  const year = Number(asked ?? today.slice(0, 4));

  // The list starts today in this month and goes on for five weeks, so the
  // end of a month never shows an almost empty page.
  const since =
    typeof params.desde === "string" && isLocalDate(params.desde)
      ? params.desde
      : month === thisMonth
        ? today
        : `${month}-01`;
  const [first, last]: [LocalDate, LocalDate] =
    view === "semana"
      ? [week, addLocalDays(week, 6)]
      : view === "ano"
        ? [`${year}-01-01`, `${year}-12-31`]
        : view === "mes"
          ? [monthWeeks(month)[0][0], monthWeeks(month).at(-1)?.[6] ?? lastOfMonth(month)]
          : [since, month === thisMonth && since === today ? later(lastOfMonth(month), addLocalDays(today, 35)) : lastOfMonth(month)];

  const [data, plan] = await Promise.all([
    loadAgenda(first, last),
    access.editsAgenda ? loadPlanning() : null,
  ]);
  const proposals = proposalsWithConflicts(data.lines);
  const clashes = proposals.filter((p) => p.conflicts.length > 0).length;

  const href = (query: Record<string, string>) => `/calendario?${new URLSearchParams(query)}`;
  const nav = {
    lista: {
      title: monthTitle(month),
      before: href({ mes: shiftMonth(month, -1) }),
      after: href({ mes: shiftMonth(month, 1) }),
    },
    semana: {
      title: <WeekTitle range={formatLocalDateRange(week, addLocalDays(week, 6))} />,
      before: href({ vista: "semana", semana: addLocalDays(week, -7) }),
      after: href({ vista: "semana", semana: addLocalDays(week, 7) }),
    },
    mes: {
      title: monthTitle(month),
      before: href({ vista: "mes", mes: shiftMonth(month, -1) }),
      after: href({ vista: "mes", mes: shiftMonth(month, 1) }),
    },
    ano: {
      title: year,
      before: href({ vista: "ano", ano: String(year - 1) }),
      after: href({ vista: "ano", ano: String(year + 1) }),
    },
  }[view];
  // A view keeps the time I was looking at.
  const at = view === "ano" ? (year === Number(today.slice(0, 4)) ? thisMonth : `${year}-01`) : view === "semana" ? addLocalDays(week, 6).slice(0, 7) : month;
  const weekOfMonth = at === thisMonth ? today : `${at}-01`;
  const segments = [
    { key: "lista", href: href({ mes: at }), label: copy.views.list },
    { key: "semana", href: href({ vista: "semana", semana: view === "semana" ? week : weekStartOf(weekOfMonth) }), label: copy.views.week },
    { key: "mes", href: href({ vista: "mes", mes: at }), label: copy.views.month },
    { key: "ano", href: href({ vista: "ano", ano: at.slice(0, 4) }), label: copy.views.year },
  ];
  const chosen =
    typeof params.dia === "string" && isLocalDate(params.dia) && params.dia.slice(0, 7) === month
      ? params.dia
      : month === thisMonth
        ? today
        : `${month}-01`;
  const startDay = view === "mes" ? chosen : first < today && today <= last ? today : first;
  const panels: PanelData = {
    day: startDay,
    places: data.places,
    bookings: data.bookings,
    notes: data.notes,
    leaders: plan?.leaders ?? [],
    categories: plan?.categories ?? [],
    proposals,
    meId: person.id,
    canRestrict: access.canManage,
  };
  const arrow =
    "grid size-12 place-items-center rounded-md hover:bg-sunken focus-visible:outline-3 focus-visible:outline-gold";

  return (
    <AgendaPanels data={panels}>
      <header className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="mr-auto flex items-center gap-1 max-sm:w-full lg:-ml-3">
          <Link href={nav.before} aria-label={copy.before} className={`${arrow} no-print`}>
            <ChevronLeft aria-hidden className="size-6" />
          </Link>
          <h1 className="text-[25px] leading-tight whitespace-nowrap sm:text-[28px] font-extrabold tracking-tight lg:text-title">
            <span className="sr-only">{t.nav.calendar}: </span>
            {nav.title}
          </h1>
          <Link href={nav.after} aria-label={copy.after} className={`${arrow} no-print`}>
            <ChevronRight aria-hidden className="size-6" />
          </Link>
          <LinkButton
            href={view === "lista" ? "/calendario" : `/calendario?vista=${view}`}
            className="no-print ml-auto sm:ml-3"
          >
            {t.calendar.today}
          </LinkButton>
        </div>
        <Segments
          className="no-print max-sm:flex-1 [&>a]:max-sm:flex-1 [&>a]:max-sm:px-2"
          label={t.calendar.viewLabel}
          items={segments.map((s) => ({ ...s, active: s.key === view }))}
        />
        {access.editsAgenda && (
          <PanelButton panel={{ kind: "add" }} aria-label={copy.addLabel} className="no-print">
            <Plus aria-hidden />
            <span className="max-sm:hidden">{copy.addLabel}</span>
          </PanelButton>
        )}
      </header>
      <div className="mb-5 empty:hidden">
        <StatusMessage params={params} />
      </div>

      {access.editsAgenda && (view === "ano" || proposals.length > 0) && (
        <section className="no-print mb-7 rounded-lg bg-papyrus px-5 py-5 sm:px-6">
          <h2 className="font-extrabold">{copy.proposals(proposals.length, clashes)}</h2>
          <p className="mb-4 text-sm">{copy.proposalsHint}</p>
          <div className="flex flex-wrap gap-3">
            <PanelButton panel={{ kind: "proposal" }} variant="outline">
              <Pencil aria-hidden />
              {copy.plan}
            </PanelButton>
            <LinkButton href="/calendario/decisoes">
              <Search aria-hidden />
              {copy.decisions}
            </LinkButton>
            {proposals.length > 0 && (
              <PanelButton panel={{ kind: "publish" }}>{copy.publish}</PanelButton>
            )}
            {view === "ano" && <PrintButton label={t.year.print} />}
          </div>
        </section>
      )}

      {view === "lista" && <AgendaListView data={data} from={since} />}
      {view === "semana" && <AgendaWeekView data={data} days={weekDays(week)} today={today} />}
      {view === "mes" && (
        <AgendaMonthView data={data} month={month} today={today} chosen={chosen} />
      )}
      {view === "ano" && <AgendaYearView data={data} year={year} today={today} />}
    </AgendaPanels>
  );
}

const later = (a: LocalDate, b: LocalDate) => (a > b ? a : b);

function monthTitle(month: string) {
  const name = formatMonthName(month);
  return (
    <>
      {name.charAt(0).toUpperCase() + name.slice(1)}{" "}
      <span className="font-medium">{month.slice(0, 4)}</span>
    </>
  );
}

/** "18 a 24" strong, "out" light. */
function WeekTitle({ range }: { range: string }) {
  range = range.replace(/ \d{4} a /, " a ");
  const at = range.lastIndexOf(" ");
  return (
    <>
      {range.slice(0, at)} <span className="font-medium">{range.slice(at + 1)}</span>
    </>
  );
}

/** Who may be "Responsável", and the kinds of event a proposal can be. */
async function loadPlanning() {
  const supabase = await createClient();
  const [leaders, categories] = await Promise.all([
    loadLeaders(),
    supabase
      .from("event_categories")
      .select("id, name")
      .eq("is_worship", false)
      .is("archived_at", null)
      .order("sort_order"),
  ]);
  if (categories.error) throw new Error(`Categories: ${categories.error.message}`);
  // "Evento extra" is what a planning meeting adds most.
  const sorted = [...categories.data].sort(
    (a, b) => Number(/extra/i.test(b.name)) - Number(/extra/i.test(a.name)),
  );
  return { leaders, categories: sorted };
}
