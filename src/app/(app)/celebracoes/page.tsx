import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, FilePen, Plus } from "lucide-react";
import { CelebrationStateChip } from "@/components/CelebrationStateChip";
import { EventCard } from "@/components/EventCard";
import { Loading } from "@/components/Loading";
import { StatusMessage } from "@/components/StatusMessage";
import { Button } from "@/components/ui/button";
import { getAccess, requirePerson } from "@/lib/auth";
import { canEditProgram, type Access } from "@/lib/domain/access";
import { groupTeamByMinistry, type TeamGroup } from "@/lib/domain/assignments";
import { formatDateLong, formatMonthName, localDayKey } from "@/lib/domain/time";
import type { TeamAssignment } from "@/lib/domain/types";
import { loadCelebrationList, type CelebrationCardData } from "@/lib/queries/celebrations";
import type { MyTeamAssignment } from "@/lib/queries/events";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.celebrations.listTitle} · ${t.app.name}` };

/** "Ver mais" adds this many; the list never asks for more than two years of Saturdays. */
const PAGE = 8;
const MAX_UPCOMING = 104;

const sectionTitle = "font-display text-lg leading-6 font-medium";
const grid = "stagger grid gap-3 md:grid-cols-2 2xl:grid-cols-3 [&>li]:grid";
const emptyCard =
  "rounded-[12px] border border-hairline bg-paper p-4 text-[15px] leading-[22px] text-stone";
const secondaryLink =
  "h-11 border border-hairline bg-paper text-[15px] text-ink shadow-none hover:bg-paper-sunk focus-visible:outline-2 focus-visible:outline-brass";

// The "Celebração" tab (Slice 3): today's or the next celebration on top,
// the next ones, then the past ones by year (`?ano=2026`), so the history is
// easy to find. Each opens /celebracoes/[id]. The title shows at once; the
// session, the URL and the queries stream in behind this page's Suspense.
export default function CelebrationsPage({ searchParams }: PageProps<"/celebracoes">) {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-[32px] leading-[38px] font-medium">
        {t.celebrations.listTitle}
      </h1>
      <Suspense fallback={<Loading />}>
        <Celebrations searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const intParam = (value: string | string[] | undefined) =>
  typeof value === "string" && /^\d{1,4}$/.test(value) ? Number(value) : null;

async function Celebrations({ searchParams }: Pick<PageProps<"/celebracoes">, "searchParams">) {
  const [person, access, params] = await Promise.all([requirePerson(), getAccess(), searchParams]);
  const now = new Date();
  const today = localDayKey(now);
  const thisYear = Number(today.slice(0, 4));
  const asked = intParam(params.proximas);
  const upcomingCount = asked ? Math.min(Math.max(asked, PAGE), MAX_UPCOMING) : PAGE;
  const askedYear = intParam(params.ano);
  const year = askedYear && askedYear >= 2000 && askedYear <= thisYear ? askedYear : thisYear;

  const data = await loadCelebrationList(person, now, { upcomingCount, year });
  // event id → my part in it, one group per ministry
  const myPart = new Map(
    [...Map.groupBy(data.mine, (a: MyTeamAssignment) => a.eventId)].map(
      ([eventId, own]): [string, TeamGroup<TeamAssignment>[]] => [eventId, groupTeamByMinistry(own)],
    ),
  );
  const card = (celebration: CelebrationCardData, size?: "large") => (
    <CelebrationCard
      celebration={celebration}
      access={access}
      mine={myPart.get(celebration.id)}
      size={size}
    />
  );
  const href = (patch: { proximas?: number; ano?: number }) => {
    const query = new URLSearchParams();
    const proximas = patch.proximas ?? upcomingCount;
    const ano = patch.ano ?? year;
    if (proximas !== PAGE) query.set("proximas", String(proximas));
    if (ano !== thisYear) query.set("ano", String(ano));
    const text = query.toString();
    return text ? `/celebracoes?${text}` : "/celebracoes";
  };
  const isToday = data.current !== null && localDayKey(data.current.startsAt) === today;
  const olderYear = data.years.includes(year - 1) ? year - 1 : null;
  const newerYear = year < thisYear ? year + 1 : null;

  return (
    <>
      <StatusMessage params={params} />
      {access.isAdmin && (
        <div className="-mt-2 flex">
          <Button asChild variant="outline" className={`${secondaryLink} w-full sm:w-auto`}>
            <Link href="/celebracoes/nova">
              <Plus aria-hidden />
              {t.celebrations.newExtra}
            </Link>
          </Button>
        </div>
      )}

      {data.current ? (
        <section aria-labelledby="atual" className="flex flex-col gap-3">
          <h2 id="atual" className={sectionTitle}>
            {isToday ? t.celebrations.today : t.celebrations.next}
          </h2>
          <div className="grid lg:max-w-[min(100%,48rem)]">{card(data.current, "large")}</div>
        </section>
      ) : (
        <p className={emptyCard}>{t.celebrations.empty}</p>
      )}

      {data.current && (
        <section aria-labelledby="proximas" className="flex flex-col gap-3">
          <h2 id="proximas" className={sectionTitle}>
            {t.celebrations.upcoming}
          </h2>
          {data.upcoming.length > 0 ? (
            <ul className={grid}>
              {data.upcoming.map((celebration) => (
                <li key={celebration.id}>{card(celebration)}</li>
              ))}
            </ul>
          ) : (
            <p className={emptyCard}>{t.celebrations.upcomingEmpty}</p>
          )}
          {data.hasMore && upcomingCount < MAX_UPCOMING && (
            <Button asChild variant="outline" className={`${secondaryLink} self-start`}>
              <Link href={href({ proximas: upcomingCount + PAGE })} scroll={false}>
                {t.celebrations.seeMore}
              </Link>
            </Button>
          )}
        </section>
      )}

      <section aria-labelledby="anteriores" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="anteriores" className={`${sectionTitle} grow`}>
            {t.celebrations.past}
          </h2>
          {data.years.length > 0 && (
            <nav aria-label={t.celebrations.yearsLabel} className="flex items-center gap-1">
              {olderYear ? (
                <Button asChild variant="outline" className={`${secondaryLink} w-11 px-0`}>
                  <Link href={href({ ano: olderYear })} scroll={false} aria-label={t.celebrations.previousYear}>
                    <ChevronLeft aria-hidden />
                  </Link>
                </Button>
              ) : (
                <span className="w-11" />
              )}
              <span className="tabular min-w-14 text-center text-[15px] font-medium" aria-current="page">
                {year}
              </span>
              {newerYear ? (
                <Button asChild variant="outline" className={`${secondaryLink} w-11 px-0`}>
                  <Link href={href({ ano: newerYear })} scroll={false} aria-label={t.celebrations.nextYear}>
                    <ChevronRight aria-hidden />
                  </Link>
                </Button>
              ) : (
                <span className="w-11" />
              )}
            </nav>
          )}
        </div>
        {data.years.length === 0 ? (
          <p className={emptyCard}>{t.celebrations.pastNone}</p>
        ) : data.past.months.length === 0 ? (
          <p className={emptyCard}>{t.celebrations.pastEmpty(year)}</p>
        ) : (
          data.past.months.map((month) => (
            <section
              key={month.month}
              aria-labelledby={`mes-${month.month}`}
              className="flex flex-col gap-2"
            >
              <h3
                id={`mes-${month.month}`}
                className="text-sm font-medium text-stone first-letter:uppercase"
              >
                {formatMonthName(month.month)}
              </h3>
              <ul className={grid}>
                {month.events.map((celebration) => (
                  <li key={celebration.id}>{card(celebration)}</li>
                ))}
              </ul>
            </section>
          ))
        )}
      </section>
    </>
  );
}

/**
 * One celebration as a card that opens its page: the date, "Mensagem com …"
 * and "Louvor com …", my part. Leaders see its state (Publicada, Rascunho,
 * Falta gente, Falta música) and a link to its Programação ("Editar
 * programação" when they may change it); others see a draft as
 * "Programação em preparação".
 */
function CelebrationCard({
  celebration,
  access,
  mine,
  size,
}: {
  celebration: CelebrationCardData;
  access: Access;
  mine?: TeamGroup<TeamAssignment>[];
  size?: "large";
}) {
  const scheduled = celebration.status === "scheduled";
  const badges = access.canManage
    ? celebration.state &&
      celebration.state !== "cancelled" && <CelebrationStateChip state={celebration.state} />
    : !celebration.published &&
      scheduled && (
        <span className="inline-flex shrink-0 items-center gap-1 rounded-[6px] bg-paper-sunk px-2 py-0.5 text-xs leading-4 font-medium text-ink">
          <FilePen aria-hidden className="size-3.5" />
          {t.celebrations.inPreparation}
        </span>
      );
  return (
    <EventCard
      event={celebration}
      href={`/celebracoes/${celebration.id}`}
      meId={access.personId}
      mine={mine}
      dateLabel={formatDateLong(celebration.startsAt)}
      size={size}
      badges={badges || undefined}
      actions={
        access.canManage
          ? {
              programHref: `/gestao/programacao/${celebration.id}`,
              programLabel: canEditProgram(access, celebration.organizerId, celebration.fixed)
                ? t.gestao.editProgram
                : undefined,
              editHref: null,
              cancelHref: null,
            }
          : undefined
      }
    />
  );
}
