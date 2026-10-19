import { Suspense } from "react";
import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Lock, Plus } from "lucide-react";
import { AnnouncementAdminList } from "@/components/AnnouncementAdminList";
import { AnnouncementCard } from "@/components/AnnouncementCard";
import { AreaTabs, MonthNav, YearNav } from "@/components/AreaNav";
import { CopyWhatsAppButton } from "@/components/CopyWhatsAppButton";
import { Loading } from "@/components/Loading";
import { RestrictedNotice } from "@/components/RestrictedNotice";
import { ScheduleGrid } from "@/components/ScheduleGrid";
import { SegmentedLinks } from "@/components/SegmentedLinks";
import { StatusMessage } from "@/components/StatusMessage";
import { TeamPanel } from "@/components/TeamsView";
import { WorshipYear } from "@/components/WorshipYear";
import { Button, buttonVariants } from "@/components/ui/button";
import { getAccess } from "@/lib/auth";
import type { Access } from "@/lib/domain/access";
import { canEditMinistry } from "@/lib/domain/access";
import { isUnread } from "@/lib/domain/announcements";
import { currentOrNextCelebration } from "@/lib/domain/calendar";
import { ministryFullName } from "@/lib/domain/ministries";
import {
  buildMonthWhatsAppText,
  buildScheduleGrid,
  mediaMark,
  yearOverview,
  type WorshipMark,
} from "@/lib/domain/schedule";
import { atLocalDateTime, formatMonthYear, isMonth, localDayKey } from "@/lib/domain/time";
import { loadEditorAnnouncements } from "@/lib/queries/announcement-editor";
import { loadAnnouncementFeed } from "@/lib/queries/announcements";
import { loadPeople } from "@/lib/queries/people";
import { loadSchedule, monthRange, type ScheduleMinistry } from "@/lib/queries/schedule";
import { confirmUrl } from "@/lib/queries/share";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.nav.media} · ${t.app.name}` };

const { midia, schedule } = t;
type Params = Record<string, string | string[] | undefined>;
type Tab = "escalas" | "avisos" | "equipe";
const TABS: Tab[] = ["escalas", "avisos", "equipe"];
const MEDIA_MARKS: WorshipMark[] = ["complete", "missing_people", "cancelled", "none"];
const secondary = cn(
  buttonVariants({ variant: "outline" }),
  "h-11 border-hairline bg-paper text-[15px] text-ink shadow-none hover:bg-paper-sunk",
);

// The Mídia e Comunicação area (Step 5.4–5.5, mockup "Gestão · Mídia e
// Comunicação"): Escalas (Dia · Mês · Ano, one row per media position),
// Avisos (the editor: every aviso, "Novo aviso") and Equipe. Its leaders
// and admin edit; other leaders read, with the lock (and see in Avisos the
// avisos meant for them). The title shows at once; access, the URL and the
// queries stream in behind this page's own Suspense.
export default function MediaAreaPage({ searchParams }: PageProps<"/gestao/midia">) {
  return (
    <>
      <h1 className="font-display text-[32px] leading-[38px] font-medium">{t.nav.media}</h1>
      <Suspense fallback={<Loading />}>
        <MediaArea searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function MediaArea({ searchParams }: Pick<PageProps<"/gestao/midia">, "searchParams">) {
  const [access, params] = await Promise.all([getAccess(), searchParams]);
  if (!access.canManage) return <RestrictedNotice title={t.gestao.restrictedLeaders} />;
  const tab = TABS.find((item) => item === params.aba) ?? "escalas";

  return (
    <>
      {access.editsMedia ? (
        <p className="-mt-3 text-sm leading-5 text-stone">{midia.editorIntro}</p>
      ) : (
        <p className="-mt-3 flex items-center gap-2 text-sm leading-5 text-stone">
          <Lock aria-hidden className="size-4 shrink-0" />
          {midia.readOnly}
        </p>
      )}
      <AreaTabs
        label={midia.tabsLabel}
        tabs={TABS}
        current={tab}
        href={(item) => `/gestao/midia?aba=${item}`}
        names={midia.tabs}
      />
      <StatusMessage params={params} />
      {tab === "escalas" && <Schedules access={access} params={params} />}
      {tab === "avisos" && <Announcements access={access} />}
      {tab === "equipe" && <TeamTab access={access} />}
    </>
  );
}

/**
 * The events the media grid shows: the celebrations, and with "Incluir
 * outros eventos" the public events (media covers what visitors come to)
 * and any event that needs or already uses a media position.
 */
const mediaColumns =
  (others: boolean) =>
  (
    event: { isWorship: boolean; visibility: string; items: readonly { neededPositionId: string | null }[] },
    assignments: readonly { positionId: string }[],
    ministries: readonly ScheduleMinistry[],
  ) => {
    if (event.isWorship) return true;
    if (!others) return false;
    if (event.visibility === "public") return true;
    const media = new Set(
      ministries.filter((m) => m.area === "media").flatMap((m) => m.positions.map((p) => p.id)),
    );
    return (
      event.items.some((i) => i.neededPositionId !== null && media.has(i.neededPositionId)) ||
      assignments.some((a) => media.has(a.positionId))
    );
  };

async function Schedules({ access, params }: { access: Access; params: Params }) {
  const now = new Date();
  const today = localDayKey(now);
  const month = isMonth(params.mes) ? params.mes : today.slice(0, 7);
  const others = params.outros === "1";
  const period = params.periodo === "dia" ? "day" : params.periodo === "ano" ? "year" : "month";
  const thisYear = Number(today.slice(0, 4));
  const askedYear =
    typeof params.ano === "string" && /^\d{4}$/.test(params.ano) ? Number(params.ano) : null;
  const year =
    askedYear && askedYear >= 2020 && askedYear <= thisYear + 2 ? askedYear : Number(month.slice(0, 4));

  const base = `/gestao/midia?aba=escalas${others ? "&outros=1" : ""}`;
  const monthHref = (m: string) => `${base}&periodo=mes&mes=${m}`;
  const periodValue = { day: "dia", month: "mes", year: "ano" }[period];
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
  // "Incluir outros eventos": a small GET form, so the server filters and back keeps it.
  const othersFilter = (
    <Form action="/gestao/midia" className="flex flex-wrap items-center gap-3">
      <input type="hidden" name="aba" value="escalas" />
      <input type="hidden" name="periodo" value={periodValue} />
      {period === "year" ? (
        <input type="hidden" name="ano" value={year} />
      ) : (
        <input type="hidden" name="mes" value={month} />
      )}
      <label className="inline-flex min-h-11 items-center gap-2 text-[15px]">
        <input
          type="checkbox"
          name="outros"
          value="1"
          defaultChecked={others}
          className="size-[18px] accent-[var(--ink)]"
        />
        {midia.includeOthers}
      </label>
      <Button type="submit" variant="outline" className={secondary}>
        {t.people.filter}
      </Button>
    </Form>
  );

  if (period === "year") {
    const from = atLocalDateTime(`${year}-01-01`, "00:00") ?? new Date(Number.NaN);
    const to = atLocalDateTime(`${year + 1}-01-01`, "00:00") ?? new Date(Number.NaN);
    const data = await loadSchedule(from, to, mediaColumns(others));
    const media = data.ministries.find((m) => m.area === "media");
    const teamSize = (eventId: string) =>
      data.assignments.filter(
        (a) => a.eventId === eventId && a.ministryId === media?.id && a.status !== "declined",
      ).length;
    const months = yearOverview(year, data.events, (event) => mediaMark(event, teamSize(event.id)));
    return (
      <>
        <div className="flex flex-wrap items-center justify-between gap-3">
          {periods}
          <YearNav year={year} href={(y) => `${base}&periodo=ano&ano=${y}`} />
        </div>
        {othersFilter}
        <WorshipYear months={months} today={today} monthHref={monthHref} legend={MEDIA_MARKS} />
      </>
    );
  }

  const { from, to } = monthRange(month);
  const [data, url] = await Promise.all([loadSchedule(from, to, mediaColumns(others)), confirmUrl()]);
  const media = data.ministries.find((m) => m.area === "media");
  if (!media) return <p className="text-[15px] text-stone">{midia.noMediaMinistry}</p>;

  const editable = canEditMinistry(access, media.id);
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
    media.positions,
    data.assignments,
    data.options.unavailability,
    data.options.busy,
  );
  const whatsapp = buildMonthWhatsAppText(
    schedule.whatsappTitle(ministryFullName(media), formatMonthYear(month)),
    buildScheduleGrid(data.events, media.positions, data.assignments, [], []),
    url,
  );
  const navHref = (m: string) => (period === "day" ? `${base}&periodo=dia&mes=${m}` : monthHref(m));

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {periods}
        <MonthNav month={month} href={navHref} />
        {editable && data.events.length > 0 && (
          <CopyWhatsAppButton text={whatsapp} label={schedule.copyMonth} />
        )}
      </div>
      {othersFilter}

      {data.events.length === 0 ? (
        <p className="rounded-[12px] border border-hairline bg-paper p-4 text-[15px] leading-[22px] text-stone">
          {midia.noEvents}
        </p>
      ) : (
        <>
          {period === "day" && (
            <nav aria-label={midia.pickEvent} className="flex flex-wrap gap-1.5">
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
                  {!event.isWorship && ` · ${event.title}`}
                </Link>
              ))}
            </nav>
          )}
          <div className="flex min-w-0 flex-col gap-2">
            <ScheduleGrid
              columns={grid.columns}
              sections={[
                {
                  ministryId: media.id,
                  ministryName: media.name,
                  editable,
                  heading: false,
                  rows: grid.rows,
                },
              ]}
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
        </>
      )}
    </>
  );
}

async function Announcements({ access }: { access: Access }) {
  const now = new Date();
  if (!access.editsMedia) {
    // Other leaders: what is meant for them, read-only.
    const feed = await loadAnnouncementFeed(access.personId);
    return (
      <>
        <p className="max-w-2xl text-[15px] leading-[22px] text-stone">
          {t.avisosEditor.readOnlyIntro}
        </p>
        {feed.items.length === 0 ? (
          <p className="max-w-2xl rounded-[12px] border border-hairline bg-paper p-4 text-[15px] leading-[22px] text-stone">
            {t.announcements.empty}
          </p>
        ) : (
          <ul className="stagger grid gap-3 md:grid-cols-2 2xl:grid-cols-3 [&>li]:grid">
            {feed.items.map((item) => (
              <li key={item.id}>
                <AnnouncementCard
                  item={item}
                  unread={isUnread(item, feed.seenAt, access.personId)}
                  meId={access.personId}
                  now={now}
                />
              </li>
            ))}
          </ul>
        )}
      </>
    );
  }

  const items = await loadEditorAnnouncements(now);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-[15px] leading-[22px] text-stone">{t.avisosEditor.intro}</p>
        <Button asChild className="h-11 gap-1.5 text-[15px]">
          <Link href="/gestao/midia/avisos/novo">
            <Plus aria-hidden className="size-4" />
            {t.avisosEditor.newAviso}
          </Link>
        </Button>
      </div>
      <AnnouncementAdminList items={items} meId={access.personId} now={now} />
    </>
  );
}

async function TeamTab({ access }: { access: Access }) {
  const data = await loadPeople();
  const media = data.teams.find((team) => team.area === "media");
  if (!media) return <p className="text-[15px] text-stone">{midia.noMediaMinistry}</p>;
  return <TeamPanel data={data} team={media} access={access} meId={access.personId} />;
}
