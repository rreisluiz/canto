import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Lock } from "lucide-react";
import { z } from "zod";
import { CopyWhatsAppButton } from "@/components/CopyWhatsAppButton";
import { Loading } from "@/components/Loading";
import { Repertoire } from "@/components/Repertoire";
import { RestrictedNotice } from "@/components/RestrictedNotice";
import { ScheduleGrid } from "@/components/ScheduleGrid";
import { SegmentedLinks } from "@/components/SegmentedLinks";
import { SongsByCelebration } from "@/components/SongsByCelebration";
import { TeamPanel } from "@/components/TeamsView";
import { WorshipYear } from "@/components/WorshipYear";
import { getAccess } from "@/lib/auth";
import type { Access } from "@/lib/domain/access";
import { canEditMinistry } from "@/lib/domain/access";
import { currentOrNextCelebration } from "@/lib/domain/calendar";
import { ministryFullName } from "@/lib/domain/ministries";
import {
  buildMonthWhatsAppText,
  buildScheduleGrid,
  songsStatus,
  worshipMark,
  yearOverview,
} from "@/lib/domain/schedule";
import {
  atLocalDateTime,
  formatMonthYear,
  isMonth,
  localDayKey,
  shiftMonth,
} from "@/lib/domain/time";
import { loadPeople } from "@/lib/queries/people";
import { searchRepertoire } from "@/lib/queries/repertoire";
import { loadCelebrationSongs, loadSchedule, monthRange } from "@/lib/queries/schedule";
import { confirmUrl } from "@/lib/queries/share";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.nav.worship} · ${t.app.name}` };

const { louvor, schedule } = t;
type Params = Record<string, string | string[] | undefined>;
type Tab = "escalas" | "musicas" | "repertorio" | "equipe";
const TABS: Tab[] = ["escalas", "musicas", "repertorio", "equipe"];
const iconLink =
  "inline-flex size-11 items-center justify-center rounded-[8px] border border-hairline bg-paper text-ink hover:bg-paper-sunk focus-visible:outline-2 focus-visible:outline-brass";

/** The tab of the URL; old Repertório links (`?q=`, `?editar=`) still open it. */
function tabOf(params: Params): Tab {
  const asked = TABS.find((tab) => tab === params.aba);
  if (asked) return asked;
  return params.q !== undefined || params.editar !== undefined ? "repertorio" : "escalas";
}

// The Louvor area (Step 4.5–4.6, mockup "Gestão · Louvor"): Escalas (Dia ·
// Mês · Ano), Músicas por sábado, Repertório and Equipe. Louvor leaders and
// admin edit; other leaders read, with the lock. The title shows at once;
// access, the URL and the queries stream in behind this page's own Suspense.
export default function WorshipAreaPage({ searchParams }: PageProps<"/gestao/louvor">) {
  return (
    <>
      <h1 className="font-display text-[32px] leading-[38px] font-medium">{t.nav.worship}</h1>
      <Suspense fallback={<Loading />}>
        <WorshipArea searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function WorshipArea({ searchParams }: Pick<PageProps<"/gestao/louvor">, "searchParams">) {
  const [access, params] = await Promise.all([getAccess(), searchParams]);
  if (!access.canManage) return <RestrictedNotice title={t.gestao.restrictedLeaders} />;
  const tab = tabOf(params);

  return (
    <>
      {access.editsWorship ? (
        <p className="-mt-3 text-sm leading-5 text-stone">{louvor.editorIntro}</p>
      ) : (
        <p className="-mt-3 flex items-center gap-2 text-sm leading-5 text-stone">
          <Lock aria-hidden className="size-4 shrink-0" />
          {t.repertoire.readOnly}
        </p>
      )}
      <nav
        aria-label={louvor.tabsLabel}
        className="-mt-2 flex gap-1 overflow-x-auto border-b border-hairline"
      >
        {TABS.map((item) => (
          <Link
            key={item}
            href={`/gestao/louvor?aba=${item}`}
            aria-current={item === tab ? "page" : undefined}
            className={cn(
              "flex min-h-11 shrink-0 items-center px-4 text-sm whitespace-nowrap transition-[box-shadow,color] duration-200 ease-soft focus-visible:outline-2 focus-visible:outline-brass",
              item === tab
                ? "font-semibold text-ink shadow-[inset_0_-2px_0_var(--ink)]"
                : "font-medium text-stone hover:text-ink",
            )}
          >
            {louvor.tabs[item]}
          </Link>
        ))}
      </nav>
      {tab === "escalas" && <Schedules access={access} params={params} />}
      {tab === "musicas" && <SongsTab access={access} params={params} />}
      {tab === "repertorio" && <RepertoireTab access={access} params={params} />}
      {tab === "equipe" && <TeamTab access={access} />}
    </>
  );
}

/** Today in São Paulo and the month of `?mes=` (this month by default). */
function monthOf(params: Params, now: Date) {
  const today = localDayKey(now);
  return { today, month: isMonth(params.mes) ? params.mes : today.slice(0, 7) };
}

function MonthNav({
  month,
  href,
}: {
  month: string;
  href: (month: string) => string;
}) {
  return (
    <div className="flex items-center gap-2">
      <Link href={href(shiftMonth(month, -1))} aria-label={schedule.previousMonth} className={iconLink}>
        <ChevronLeft aria-hidden className="size-5" />
      </Link>
      <h2 className="min-w-44 text-center font-display text-xl leading-7 font-medium first-letter:uppercase">
        {formatMonthYear(month)}
      </h2>
      <Link href={href(shiftMonth(month, 1))} aria-label={schedule.nextMonth} className={iconLink}>
        <ChevronRight aria-hidden className="size-5" />
      </Link>
    </div>
  );
}

async function Schedules({ access, params }: { access: Access; params: Params }) {
  const now = new Date();
  const { today, month } = monthOf(params, now);
  const period = params.periodo === "dia" ? "day" : params.periodo === "ano" ? "year" : "month";
  const thisYear = Number(today.slice(0, 4));
  const askedYear = typeof params.ano === "string" && /^\d{4}$/.test(params.ano) ? Number(params.ano) : null;
  const year = askedYear && askedYear >= 2020 && askedYear <= thisYear + 2 ? askedYear : Number(month.slice(0, 4));

  const base = "/gestao/louvor?aba=escalas";
  const monthHref = (m: string) => `${base}&periodo=mes&mes=${m}`;
  const periods = (
    <div className="w-full max-w-xs">
      <SegmentedLinks
        label={schedule.periodLabel}
        items={[
          { href: `${base}&periodo=dia&mes=${month}`, label: schedule.periods.day, active: period === "day" },
          { href: monthHref(month), label: schedule.periods.month, active: period === "month" },
          { href: `${base}&periodo=ano&ano=${year}`, label: schedule.periods.year, active: period === "year" },
        ]}
      />
    </div>
  );

  if (period === "year") {
    const from = atLocalDateTime(`${year}-01-01`, "00:00") ?? new Date(Number.NaN);
    const to = atLocalDateTime(`${year + 1}-01-01`, "00:00") ?? new Date(Number.NaN);
    const data = await loadSchedule(from, to, (event) => event.isWorship);
    const worship = data.ministries.find((m) => m.area === "worship");
    const teamSize = (eventId: string) =>
      data.assignments.filter(
        (a) => a.eventId === eventId && a.ministryId === worship?.id && a.status !== "declined",
      ).length;
    const months = yearOverview(year, data.events, (event) =>
      worshipMark(event, teamSize(event.id)),
    );
    return (
      <>
        <div className="flex flex-wrap items-center justify-between gap-3">
          {periods}
          <div className="flex items-center gap-2">
            <Link href={`${base}&periodo=ano&ano=${year - 1}`} aria-label={t.year.previous} className={iconLink}>
              <ChevronLeft aria-hidden className="size-5" />
            </Link>
            <h2 className="min-w-20 text-center font-display text-xl leading-7 font-medium tabular">{year}</h2>
            <Link href={`${base}&periodo=ano&ano=${year + 1}`} aria-label={t.year.next} className={iconLink}>
              <ChevronRight aria-hidden className="size-5" />
            </Link>
          </div>
        </div>
        <WorshipYear months={months} today={today} monthHref={monthHref} />
      </>
    );
  }

  const { from, to } = monthRange(month);
  const [data, songs, url] = await Promise.all([
    loadSchedule(from, to, (event) => event.isWorship),
    period === "day" ? loadCelebrationSongs(from, to) : Promise.resolve([]),
    confirmUrl(),
  ]);
  const worship = data.ministries.find((m) => m.area === "worship");
  if (!worship) return <p className="text-[15px] text-stone">{louvor.noWorshipMinistry}</p>;

  const editable = canEditMinistry(access, worship.id);
  const accentId =
    currentOrNextCelebration(
      data.events.filter((e) => e.status === "scheduled"),
      now,
    )?.id ?? null;
  const dayId =
    typeof params.evento === "string" && data.events.some((e) => e.id === params.evento)
      ? params.evento
      : (accentId ?? data.events[0]?.id ?? null);
  const columns = period === "day" ? data.events.filter((e) => e.id === dayId) : data.events;
  const grid = buildScheduleGrid(
    columns,
    worship.positions,
    data.assignments,
    data.options.unavailability,
    data.options.busy,
  );
  const whatsapp = buildMonthWhatsAppText(
    schedule.whatsappTitle(ministryFullName(worship), formatMonthYear(month)),
    buildScheduleGrid(data.events, worship.positions, data.assignments, [], []),
    url,
  );
  const navHref = (m: string) =>
    period === "day" ? `${base}&periodo=dia&mes=${m}` : monthHref(m);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {periods}
        <MonthNav month={month} href={navHref} />
        {editable && data.events.length > 0 && (
          <CopyWhatsAppButton text={whatsapp} label={schedule.copyMonth} />
        )}
      </div>

      {data.events.length === 0 ? (
        <p className="rounded-[12px] border border-hairline bg-paper p-4 text-[15px] leading-[22px] text-stone">
          {schedule.noEvents}
        </p>
      ) : (
        <>
          {period === "day" && (
            <nav aria-label={louvor.pickCelebration} className="flex flex-wrap gap-1.5">
              {data.events.map((event) => (
                <Link
                  key={event.id}
                  href={`${base}&periodo=dia&mes=${month}&evento=${event.id}`}
                  aria-current={event.id === dayId ? "page" : undefined}
                  className={cn(
                    "inline-flex min-h-11 items-center rounded-full border px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-brass",
                    event.id === dayId
                      ? "border-ink bg-paper-sunk text-ink"
                      : "border-hairline bg-paper text-stone hover:text-ink",
                    event.status === "cancelled" && "line-through",
                  )}
                >
                  {localDayKey(event.startsAt).slice(8)}/{month.slice(5)}
                </Link>
              ))}
            </nav>
          )}
          <div
            className={cn(
              "flex flex-col gap-5",
              period === "day" && "xl:grid xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] xl:items-start",
            )}
          >
            <div className="flex min-w-0 flex-col gap-2">
              <ScheduleGrid
                columns={grid.columns}
                sections={[
                  {
                    ministryId: worship.id,
                    ministryName: worship.name,
                    editable,
                    heading: false,
                    rows: grid.rows,
                  },
                ]}
                songs={grid.columns.map(songsStatus)}
                assignments={data.assignments}
                accentId={period === "day" ? null : accentId}
                options={data.options}
                canRegister={access.editsPeople}
                meId={access.personId}
                now={now}
                eventHrefPrefix="/gestao/programacao/"
              />
              <p className="text-xs leading-4 text-stone">{schedule.legend}</p>
            </div>
            {period === "day" && (
              <SongsByCelebration
                celebrations={songs.filter((c) => c.id === dayId)}
                editable={access.editsWorship}
              />
            )}
          </div>
        </>
      )}
    </>
  );
}

async function SongsTab({ access, params }: { access: Access; params: Params }) {
  const { month } = monthOf(params, new Date());
  const { from, to } = monthRange(month);
  const celebrations = await loadCelebrationSongs(from, to);
  return (
    <>
      <MonthNav month={month} href={(m) => `/gestao/louvor?aba=musicas&mes=${m}`} />
      {celebrations.length === 0 ? (
        <p className="rounded-[12px] border border-hairline bg-paper p-4 text-[15px] leading-[22px] text-stone">
          {schedule.noEvents}
        </p>
      ) : (
        <SongsByCelebration celebrations={celebrations} editable={access.editsWorship} />
      )}
    </>
  );
}

async function RepertoireTab({ access, params }: { access: Access; params: Params }) {
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 120) : "";
  const editId =
    typeof params.editar === "string" && z.uuid().safeParse(params.editar).success
      ? params.editar
      : null;
  const archived = params.arquivadas === "1";
  const songs = await searchRepertoire(q, new Date(), archived);
  return (
    <div>
      {/* A new search or ?editar= starts the list again (which form is open). */}
      <Repertoire
        key={`${q}|${editId ?? ""}|${archived}`}
        songs={songs}
        q={q}
        archived={archived}
        editable={access.editsWorship}
        editId={editId}
      />
    </div>
  );
}

async function TeamTab({ access }: { access: Access }) {
  const data = await loadPeople();
  const worship = data.teams.find((team) => team.area === "worship");
  if (!worship) return <p className="text-[15px] text-stone">{louvor.noWorshipMinistry}</p>;
  return <TeamPanel data={data} team={worship} access={access} meId={access.personId} />;
}
