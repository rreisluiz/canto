import { Suspense } from "react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { Ban, Copy, FileText, Pencil, RotateCcw, Trash2 } from "lucide-react";
import { z } from "zod";
import { AnswerButtons } from "@/components/AnswerButtons";
import { AttachmentChips } from "@/components/AttachmentChips";
import { CommentsSection } from "@/components/CommentsSection";
import { Empty, LinkButton, Mark, MyPart, PageHead, SectionTitle } from "@/components/kit";
import { Loading } from "@/components/Loading";
import { MeetingBoard } from "@/components/meeting/MeetingBoard";
import { PersonAvatar } from "@/components/PersonName";
import { ProgramTimeline } from "@/components/ProgramTimeline";
import { StateBar } from "@/components/StateBar";
import { StatusMessage } from "@/components/StatusMessage";
import { TeamList } from "@/components/TeamList";
import { ActionButton } from "@/components/useAction";
import { publishProposals } from "@/lib/actions/agenda";
import { openMeeting } from "@/lib/actions/meeting";
import { getAccess, requirePerson } from "@/lib/auth";
import { canEditEvent, canEditProgram } from "@/lib/domain/access";
import { answerOptions, canAnswer } from "@/lib/domain/assignments";
import { canDeleteEvent, mayDelete } from "@/lib/domain/deletion";
import { inviteText, minutesText } from "@/lib/domain/meetings";
import { formatDateLong, formatLocalDateRange, formatTime, localDayKey } from "@/lib/domain/time";
import { canViewProgram } from "@/lib/domain/visibility";
import { loadCelebration } from "@/lib/queries/celebration";
import { loadComments } from "@/lib/queries/comments";
import { loadEventFormOptions } from "@/lib/queries/event-form";
import { loadEventMeta } from "@/lib/queries/event-meta";
import { loadMeeting } from "@/lib/queries/meeting";
import { eventTitle } from "@/lib/queries/event-title";
import { t } from "@/i18n/pt-BR";

export async function generateMetadata({
  params,
}: Pick<PageProps<"/calendario/[id]">, "params">): Promise<Metadata> {
  return eventTitle((await params).id, "day", t.nav.calendar);
}
const copy = t.agendaApp;

// Any event that isn't a celebration: when, where, who; a meeting also has
// its pauta and ata here. Celebrations have their own page.
export default function EventPage(props: PageProps<"/calendario/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <EventDetail {...props} />
    </Suspense>
  );
}

async function EventDetail({ params, searchParams }: PageProps<"/calendario/[id]">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const person = await requirePerson();
  const [access, day, meta, meeting, comments, query] = await Promise.all([
    getAccess(),
    loadCelebration(id, person, false),
    loadEventMeta(id),
    loadMeeting(id, person.id),
    loadComments(id),
    searchParams,
  ]);
  if (!day || !meta) notFound();
  const { event, items, team, mine, files } = day;
  if (event.isWorship) redirect(access.canManage ? `/gestao/sabado/${id}` : `/celebracoes/${id}`);

  const extra = { coordinatorId: day.coordinatorId, proposed: meta.proposed };
  const canEdit = canEditEvent(access, day.organizerId, day.fixed, extra);
  const now = new Date();
  const cancelled = event.status === "cancelled";
  const programVisible = canViewProgram({
    published: day.programPublishedAt !== null,
    isAdmin: access.isAdmin,
    isLeader: access.leads.length > 0,
    isAssigned: mine.length > 0,
  });
  const first = localDayKey(event.startsAt);
  const last = localDayKey(event.endsAt);
  const when =
    first === last
      ? copy.whenAt(formatDateLong(event.startsAt), formatTime(event.startsAt), formatTime(event.endsAt))
      : copy.whenSeveral(
          formatLocalDateRange(first, last),
          formatTime(event.startsAt),
          formatTime(event.endsAt),
        );
  const needsPeople = meeting !== null && (canEdit || meeting.writesMinutes);
  const people = needsPeople ? (await loadEventFormOptions()).people : [];
  const back = `?voltar=${encodeURIComponent(`/calendario/${id}`)}`;
  const host = (await headers()).get("host") ?? "";
  const url = `${host.startsWith("localhost") ? "http" : "https"}://${host}/calendario/${id}`;
  const answered = team
    .flatMap((group) => group.people)
    .filter((member) => member.assignments.some((a) => a.status !== "pending")).length;
  const deletable = mayDelete(
    canDeleteEvent(
      access,
      { organizerId: day.organizerId, startsAt: event.startsAt, fixed: day.fixed },
      answered,
      now,
    ),
  );
  const jobs = [...new Set(mine.map((a) => a.position.name))].join(", ");

  return (
    <>
      <StatusMessage params={query} />
      <PageHead
        title={
          meeting?.closedAt && meeting.minutes
            ? t.meeting.minutesOf(event.title)
            : event.title
        }
        above={
          <span className="font-medium text-ink">
            {when.charAt(0).toUpperCase() + when.slice(1)}
            {event.locationName && `, ${event.locationName}`}
          </span>
        }
      />

      <div className="mb-8 flex flex-col gap-4 empty:hidden">
        {cancelled ? (
          <StateBar state="cancelled" detail={event.cancelReason} sticky={false} />
        ) : meta.proposed ? (
          <StateBar
            state="proposal"
            detail={copy.proposedHint}
            sticky={false}
            action={
              access.editsAgenda && (
                <ActionButton action={publishProposals.bind(null, [id])}>{copy.publishOne}</ActionButton>
              )
            }
          />
        ) : (
          canEdit && (
            <StateBar state="published" title={t.state.event.onAgenda} detail={meta.privacy} sticky={false} />
          )
        )}
        {(meta.organizer || meta.privacy) && (
          <p className="text-soft">
            {[meta.organizer && copy.responsible(meta.organizer), meta.privacy]
              .filter(Boolean)
              .join(". ")}
          </p>
        )}
        {mine.length > 0 && (
          <div className="flex flex-wrap items-center gap-4">
            <MyPart>{t.event.youAre(jobs)}</MyPart>
            {canAnswer(event, now) && mine.some((a) => a.status === "pending") && (
              <AnswerButtons eventId={id} {...answerOptions(mine.map((a) => a.status))} />
            )}
          </div>
        )}
        {meta.notes && <p className="max-w-prose whitespace-pre-line">{meta.notes}</p>}
      </div>

      {meeting && (
        <MeetingBoard
          meeting={meeting}
          people={people}
          guests={meta.guests}
          isPrivate={meta.isPrivate}
          canEdit={canEdit}
          meId={person.id}
          invite={inviteText({
            title: event.title,
            startsAt: event.startsAt,
            endsAt: event.endsAt,
            place: event.locationName,
            topics: meeting.topics,
            url,
          })}
          minutesText={
            meeting.minutes
              ? minutesText({
                  title: event.title,
                  startsAt: event.startsAt,
                  topics: meeting.topics,
                  body: meeting.minutes.body,
                  decisions: meeting.minutes.decisions,
                  participants: meeting.minutes.participants.map((p) => p.name),
                })
              : ""
          }
        />
      )}

      {(items.length > 0 || team.length > 0 || files.length > 0 || (!meeting && meta.guests.length > 0)) && (
        <div className="mt-10 grid gap-x-16 gap-y-10 first:mt-0 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          {items.length > 0 && (
            <section>
              <SectionTitle className="mb-3">{t.program.heading}</SectionTitle>
              {programVisible ? (
                <ProgramTimeline
                  items={items}
                  eventStartsAt={event.startsAt}
                  now={now}
                  live
                  highlight={!cancelled}
                  meId={person.id}
                />
              ) : (
                <Empty>{t.celebrations.inPreparation}</Empty>
              )}
            </section>
          )}
          <div className="flex flex-col gap-10">
            {team.length > 0 && (
              <section>
                <SectionTitle className="pb-3">{t.team.title}</SectionTitle>
                <TeamList groups={team} meId={person.id} answers={access.canManage} />
              </section>
            )}
            {!meeting && meta.guests.length > 0 && (
              <section>
                <SectionTitle className="pb-3">{t.eventForm.guests}</SectionTitle>
                <ul className="flex flex-wrap gap-x-5 gap-y-3">
                  {meta.guests.map((guest) => (
                    <li key={guest.id} className="flex items-center gap-2">
                      <PersonAvatar name={guest.name} photoPath={guest.photoPath} size="md" />
                      {guest.name}
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {files.length > 0 && (
              <section>
                <SectionTitle className="pb-3">{t.attachments.title}</SectionTitle>
                <AttachmentChips items={files} />
              </section>
            )}
          </div>
        </div>
      )}

      {(canEdit || canEditProgram(access, day.organizerId, day.fixed, extra)) && (
        <div className="no-print mt-10 flex flex-wrap items-start gap-3">
          {canEdit && !cancelled && (
            <LinkButton href={`/calendario/${id}/editar${back}`}>
              <Pencil aria-hidden />
              {t.calendar.edit}
            </LinkButton>
          )}
          {!meeting && (
            <LinkButton href={`/gestao/programacao/${id}`}>
              <FileText aria-hidden />
              {t.gestao.editProgram}
            </LinkButton>
          )}
          {canEdit && !meeting && (
            <ActionButton variant="outline" action={openMeeting.bind(null, id)}>
              <Copy aria-hidden />
              {t.meeting.makeMeeting}
            </ActionButton>
          )}
          {canEdit &&
            (cancelled ? (
              <LinkButton href={`/calendario/${id}/reativar${back}`}>
                <RotateCcw aria-hidden />
                {t.calendar.reactivate}
              </LinkButton>
            ) : (
              <LinkButton href={`/calendario/${id}/cancelar${back}`}>
                <Ban aria-hidden />
                {t.calendar.cancel}
              </LinkButton>
            ))}
          {deletable && !meeting?.closedAt && (
            <LinkButton href={`/calendario/${id}/excluir?voltar=%2Fcalendario`}>
              <Trash2 aria-hidden />
              {t.calendar.delete}
            </LinkButton>
          )}
        </div>
      )}
      {mine.length === 0 && !canEdit && team.length === 0 && items.length === 0 && !meeting && (
        <Mark tone="soft">{copy.nothingElse}</Mark>
      )}

      <div className="mt-12 max-w-[860px]">
        <CommentsSection
          eventId={id}
          comments={comments}
          meId={person.id}
          isAdmin={access.isAdmin}
          now={now}
        />
      </div>
    </>
  );
}
