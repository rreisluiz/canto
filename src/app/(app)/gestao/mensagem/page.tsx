import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import {
  AnswerMark,
  dayParts,
  Empty,
  LinkButton,
  Notice,
  PageHead,
  Segments,
} from "@/components/kit";
import { Loading } from "@/components/Loading";
import { ManageGate } from "@/components/ManageGate";
import { loadDay } from "@/components/saturday/loadDay";
import { NewSeries } from "@/components/sermon/NewSeries";
import { SermonPanel } from "@/components/sermon/SermonPanel";
import { getAccess } from "@/lib/auth";
import { formatDateLong, localDayKey, toLocal } from "@/lib/domain/time";
import { loadSermons, type SermonDay } from "@/lib/queries/sermons";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.sermonPage.title} · ${t.app.name}` };

const copy = t.sermonPage;
type Props = PageProps<"/gestao/mensagem">;

// Mensagem: the year's messages in a line, so a series is planned as one
// thing and nobody finds out on Friday that there is no preacher.
export default function SermonsPage({ searchParams }: Props) {
  return (
    <div>
      <Suspense fallback={<Loading />}>
        <ManageGate area="sermon">
          <Sermons searchParams={searchParams} />
        </ManageGate>
      </Suspense>
    </div>
  );
}

async function Sermons({ searchParams }: Pick<Props, "searchParams">) {
  const [query, access] = await Promise.all([searchParams, getAccess()]);
  const now = new Date();
  const thisYear = Number(localDayKey(now).slice(0, 4));
  const asked = Number(query.ano);
  const year = asked >= 2020 && asked <= thisYear + 2 ? asked : thisYear;
  const base = `/gestao/mensagem?ano=${year}`;
  const editing = typeof query.editar === "string" ? query.editar : null;
  const [days, day] = await Promise.all([
    loadSermons(year),
    editing ? loadDay(editing, access) : null,
  ]);
  // The past is a click away; the page opens on what can still change.
  const showPast = query.tudo === "1" || year < thisYear;
  const upcoming = days.filter((one) => one.startsAt.getTime() > now.getTime() - 86_400_000);
  const shown = showPast ? days : upcoming;
  const serving = (one: SermonDay) => one.preachers.filter((p) => p.status !== "declined");
  const without = upcoming.filter((one) => one.status === "scheduled" && serving(one).length === 0);
  const months = [...Map.groupBy(shown, (one) => localDayKey(one.startsAt).slice(0, 7)).values()];
  const staffs = access.editsSermon;
  const team =
    day?.data.lines.sermonPositionId != null
      ? (day.teams.find((one) =>
          one.rows.some((row) => row.position.id === day.data.lines.sermonPositionId),
        ) ?? null)
      : null;

  return (
    <>
      <PageHead title={copy.title}>
        <Segments
          label={copy.year}
          items={[thisYear - 1, thisYear, thisYear + 1].map((one) => ({
            href: `/gestao/mensagem?ano=${one}`,
            label: String(one),
            active: one === year,
          }))}
        />
        {access.editsSermon && <NewSeries />}
      </PageHead>
      {without.length > 0 && (
        <Notice
          tone="papyrus"
          className="mb-8"
          action={
            staffs && (
              <LinkButton
                href={`${base}&editar=${without[0].id}&escolher=1`}
                variant="default"
                scroll={false}
              >
                {copy.choose}
              </LinkButton>
            )
          }
        >
          <p className="font-extrabold">{copy.missingTitle(without.length)}</p>
          <p>{copy.missingFirst(formatDateLong(without[0].startsAt))}</p>
        </Notice>
      )}
      {!showPast && upcoming.length < days.length && (
        <p className="mb-4">
          <Link
            href={`${base}&tudo=1`}
            className="inline-flex min-h-11 items-center font-bold text-primary underline decoration-1 underline-offset-4"
          >
            {copy.showPast}
          </Link>
        </p>
      )}
      {shown.length === 0 && <Empty>{copy.empty}</Empty>}
      <div className="flex flex-col gap-10">
        {months.map((month) => (
          <section
            key={localDayKey(month[0].startsAt).slice(0, 7)}
            className="grid gap-x-6 gap-y-2 lg:grid-cols-[150px_minmax(0,1fr)]"
          >
            <h2 className="text-section font-extrabold first-letter:uppercase lg:pt-4">
              {dayParts.monthLong(month[0].startsAt)}
            </h2>
            <ul>
              {month.map((one) => (
                <SermonRow key={one.id} day={one} base={base} staffs={staffs} />
              ))}
            </ul>
          </section>
        ))}
      </div>
      {day && (
        <SermonPanel
          key={day.data.event.id}
          eventId={day.data.event.id}
          title={copy.edit(formatDateLong(day.data.event.startsAt))}
          backHref={base}
          lines={day.data.lines}
          team={team}
          options={day.options}
          messages={day.data.messages}
          ministries={day.data.ministries.map(({ id, name }) => ({ id, name }))}
          editable={(access.editsSermon || day.editable) && day.data.event.status !== "cancelled"}
          writesTexts={access.writesTexts}
          canRegister={access.editsPeople}
          isAdmin={access.isAdmin}
          meId={access.personId}
          choosing={query.escolher === "1"}
        />
      )}
    </>
  );
}

function SermonRow({ day, base, staffs }: { day: SermonDay; base: string; staffs: boolean }) {
  const cancelled = day.status === "cancelled";
  return (
    <li className="relative grid min-h-[78px] grid-cols-[52px_minmax(0,1fr)] items-center gap-x-4 gap-y-1 border-t border-line py-2.5 hover:bg-sunken/60 md:grid-cols-[60px_minmax(0,1.3fr)_minmax(0,1.1fr)_minmax(0,0.6fr)]">
      <span
        className={cn("dz text-primary", cancelled && "text-soft")}
        style={{ "--s": 46, "--S": 48 } as React.CSSProperties}
      >
        {toLocal(day.startsAt).getDate()}
      </span>
      {cancelled ? (
        <p className="text-soft md:col-span-3">
          {[day.cancelReason, copy.noCelebration].filter(Boolean).join(", ")}
        </p>
      ) : (
        <>
          <div>
            <h3 className={cn("font-display text-[1.6rem] leading-tight", !day.theme && "text-soft")}>
              <Link
                href={`${base}&editar=${day.id}`}
                scroll={false}
                className="after:absolute after:inset-0"
              >
                {day.theme ?? copy.themeOpen}
                <span className="sr-only">, {formatDateLong(day.startsAt)}</span>
              </Link>
            </h3>
            {day.passage && <p className="text-sm text-soft">{day.passage}</p>}
          </div>
          <div className="max-md:col-start-2">
            {day.preachers.map((person) => (
              <p key={person.personId} className="flex flex-wrap items-center gap-x-3">
                <b>{person.name}</b>
                <AnswerMark status={person.status} />
              </p>
            ))}
            {day.preachers.every((p) => p.status === "declined") &&
              (staffs ? (
                <LinkButton
                  href={`${base}&editar=${day.id}&escolher=1`}
                  scroll={false}
                  className="relative z-[1]"
                >
                  <Plus aria-hidden />
                  {copy.choose}
                </LinkButton>
              ) : (
                <p className="text-soft">{t.kit.noPreacher}</p>
              ))}
          </div>
          {day.series && (
            <p className="text-gold-text max-md:col-start-2">{copy.series(day.series)}</p>
          )}
        </>
      )}
    </li>
  );
}
