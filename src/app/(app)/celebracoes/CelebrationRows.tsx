import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { CelebrationStateChip } from "@/components/CelebrationStateChip";
import { preacherLine, themeOf } from "@/components/EventRow";
import { Empty, LinkButton, MyPart, RowDay, Rows, SectionTitle } from "@/components/kit";
import { StateTag } from "@/components/StateBar";
import { cantoOf } from "@/lib/domain/canto";
import { formatTime } from "@/lib/domain/time";
import type { CelebrationCardData, CelebrationListData } from "@/lib/queries/celebrations";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

const copy = t.celebrations;

/**
 * The celebrations as a list: Próximas ("Ver mais sábados") and Já
 * aconteceram, by year. Members read theme, preacher and their own part;
 * leaders also see where each one stands.
 */
export function CelebrationRows({
  data,
  base,
  hrefOf,
  upcomingCount,
  page,
  year,
  thisYear,
  leader,
}: {
  data: CelebrationListData;
  /** This page, for "Ver mais" and the years. */
  base: string;
  hrefOf: (id: string) => string;
  upcomingCount: number;
  page: number;
  year: number;
  thisYear: number;
  leader: boolean;
}) {
  const href = (patch: { proximas?: number; ano?: number }) => {
    const query = new URLSearchParams();
    const proximas = patch.proximas ?? upcomingCount;
    const ano = patch.ano ?? year;
    if (proximas !== page) query.set("proximas", String(proximas));
    if (ano !== thisYear) query.set("ano", String(ano));
    return query.size > 0 ? `${base}?${query}` : base;
  };
  const jobs = new Map(
    [...Map.groupBy(data.mine, (a) => a.eventId)].map(([id, own]) => [
      id,
      [...new Set(own.filter((a) => a.status !== "declined").map((a) => a.position.name))].join(", "),
    ]),
  );
  const row = (c: CelebrationCardData) => (
    <li key={c.id}>
      <Row celebration={c} href={hrefOf(c.id)} leader={leader} mine={jobs.get(c.id) ?? ""} />
    </li>
  );
  const upcoming = leader && data.current ? [data.current, ...data.upcoming] : data.upcoming;
  const past = data.past.months.flatMap((m) => m.events);

  return (
    <div className="flex flex-col gap-12">
      {(data.current || leader) && (
        <section aria-labelledby="proximas">
          <SectionTitle id="proximas" className="pb-3">
            {copy.upcoming}
          </SectionTitle>
          {upcoming.length > 0 ? <Rows>{upcoming.map(row)}</Rows> : <Empty>{copy.upcomingEmpty}</Empty>}
          {data.hasMore && (
            <LinkButton href={href({ proximas: upcomingCount + page })} scroll={false} className="mt-5">
              {copy.moreSaturdays}
            </LinkButton>
          )}
        </section>
      )}
      <section aria-labelledby="anteriores">
        <SectionTitle
          id="anteriores"
          className="pb-3"
          aside={
            data.years.length > 0 && (
              <nav aria-label={copy.yearsLabel} className="flex items-center gap-1">
                <YearLink
                  href={data.years.includes(year - 1) ? href({ ano: year - 1 }) : null}
                  label={copy.previousYear}
                >
                  <ChevronLeft aria-hidden />
                </YearLink>
                <span className="tabular min-w-14 text-center font-bold" aria-current="page">
                  {year}
                </span>
                <YearLink href={year < thisYear ? href({ ano: year + 1 }) : null} label={copy.nextYear}>
                  <ChevronRight aria-hidden />
                </YearLink>
              </nav>
            )
          }
        >
          {copy.past}
        </SectionTitle>
        {past.length > 0 ? (
          <Rows>{past.map(row)}</Rows>
        ) : (
          <Empty>{data.years.length === 0 ? copy.pastNone : copy.pastEmpty(year)}</Empty>
        )}
      </section>
    </div>
  );
}

function YearLink({ href, label, children }: { href: string | null; label: string; children: React.ReactNode }) {
  if (!href) return <span className="size-12" />;
  return (
    <Link
      href={href}
      scroll={false}
      aria-label={label}
      className="grid size-12 place-items-center rounded-md text-primary hover:bg-sunken"
    >
      {children}
    </Link>
  );
}

function Row({
  celebration: c,
  href,
  leader,
  mine,
}: {
  celebration: CelebrationCardData;
  href: string;
  leader: boolean;
  mine: string;
}) {
  const cancelled = c.status === "cancelled";
  const theme = themeOf(c);
  const canto = cantoOf(c.startsAt);
  return (
    <article className="relative flex flex-wrap items-center gap-x-4 gap-y-2 py-4 hover:bg-sunken/70">
      <RowDay date={c.startsAt} muted={cancelled} />
      <div className="min-w-0 flex-1 basis-44">
        <h3
          className={cn(
            cancelled ? "font-bold" : "font-display text-[1.625rem] leading-tight",
          )}
        >
          <Link href={href} className="after:absolute after:inset-0">
            {cancelled ? copy.noCelebration : (theme ?? (leader ? t.kit.openTheme : c.title))}
          </Link>
        </h3>
        <p className="text-sm text-soft">
          {cancelled
            ? c.cancelReason
            : (preacherLine(c) ?? (leader ? t.kit.noPreacher : t.kit.at(formatTime(c.startsAt))))}
        </p>
        {canto && !cancelled && <p className="font-display text-sm text-gold-text">{t.kit.canto(canto)}</p>}
      </div>
      {mine && !cancelled && <MyPart>{t.event.youAre(mine)}</MyPart>}
      {leader && (
        <div className="flex items-center gap-2 max-sm:w-full max-sm:pl-[74px]">
          {!cancelled && <StateTag state={c.published ? "published" : "draft"} />}
          {(c.state === "cancelled" || c.state === "missing_people" || c.state === "missing_songs") && (
            <CelebrationStateChip state={c.state} />
          )}
          {/* The whole row opens it; this says so. */}
          <span
            aria-hidden
            className="hidden min-h-11 items-center rounded-md border-[1.5px] border-primary px-4 text-sm font-bold text-primary sm:ml-2 sm:inline-flex"
          >
            {copy.open}
          </span>
        </div>
      )}
      {!leader && !c.published && !cancelled && (
        <span className="text-xs font-semibold text-soft">{copy.inPreparation}</span>
      )}
    </article>
  );
}
