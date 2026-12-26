import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { textLink } from "@/components/kit";
import { Loading } from "@/components/Loading";
import { ManageGate } from "@/components/ManageGate";
import { ProgramBoard } from "@/components/program/ProgramBoard";
import { loadDay } from "@/components/saturday/loadDay";
import { contextOf, SaturdayHead } from "@/components/saturday/SaturdayHead";
import { getAccess } from "@/lib/auth";
import { joinNames } from "@/lib/domain/people";
import { formatDateLong } from "@/lib/domain/time";
import { eventTitle } from "@/lib/queries/event-title";
import { t } from "@/i18n/pt-BR";

export async function generateMetadata({
  params,
}: Pick<PageProps<"/gestao/programacao/[eventId]">, "params">): Promise<Metadata> {
  return eventTitle((await params).eventId, "program", t.nav.program);
}

type Props = PageProps<"/gestao/programacao/[eventId]">;

// "Montar programa" for any event: a Saturday, a meeting, a rehearsal.
export default function ProgramPage({ params, searchParams }: Props) {
  return (
    <div>
      <Suspense fallback={<Loading />}>
        <ManageGate area={["celebrations", "repertoire", "schedules"]}>
          <Program params={params} searchParams={searchParams} />
        </ManageGate>
      </Suspense>
    </div>
  );
}

async function Program({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const [{ eventId }, query, access] = await Promise.all([params, searchParams, getAccess()]);
  const day = await loadDay(eventId, access);
  if (!day) notFound();
  const { data, options, teams, points, editable, songsEditable } = day;
  const { event, items, lines, types, positions, messages, undo } = data;
  const { message, worship } = lines.highlights;
  const preachers = joinNames(message?.preachers.map((p) => p.personName) ?? []);
  const conducts = [worship?.group, worship?.format].filter(Boolean).join(", ");
  return (
    <ProgramBoard
      eventId={event.id}
      eventStartsAt={event.startsAt}
      dayName={formatDateLong(event.startsAt)}
      heading={
        <>
          <SaturdayHead data={data} />
          <p className="-mt-4 mb-3">
            <Link href={`/gestao/sabado/${event.id}`} className={textLink}>
              {t.sermonPage.openDay}
            </Link>
          </p>
        </>
      }
      previewTitle={event.isWorship ? (lines.theme ?? event.title) : event.title}
      previewLines={[
        preachers && t.event.messageWith(preachers),
        conducts && t.event.worshipWith(conducts),
      ].filter((line): line is string => Boolean(line))}
      items={items}
      teams={teams}
      options={options}
      points={points}
      published={event.publishedAt !== null}
      proposed={event.proposed}
      status={event.status}
      cancelReason={event.cancelReason}
      undo={undo}
      editable={editable}
      songsEditable={songsEditable}
      types={types}
      positions={positions}
      facts={event.isWorship ? contextOf(data) : undefined}
      messages={messages}
      canRegister={access.editsPeople}
      meId={access.personId}
      songFor={typeof query.musica === "string" ? query.musica : null}
      coordination={event.coordinatorName ?? event.organizerName ?? t.board.coordination}
    />
  );
}
