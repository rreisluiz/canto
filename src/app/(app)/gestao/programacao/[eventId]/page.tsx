import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CircleCheck, FilePen, Lock, MapPin, Repeat, RotateCcw, Trash2 } from "lucide-react";
import { z } from "zod";
import { BackLink } from "@/components/BackLink";
import { CopyWhatsAppButton } from "@/components/CopyWhatsAppButton";
import { AttachmentsPanel } from "@/components/AttachmentsPanel";
import { CommentsSection } from "@/components/CommentsSection";
import { EventTeam } from "@/components/EventTeam";
import { LinesEditor } from "@/components/LinesEditor";
import { ProgramEditor, type AssignContext } from "@/components/ProgramEditor";
import { PublishProgramButton } from "@/components/PublishProgramButton";
import { ReadinessPanel } from "@/components/ReadinessPanel";
import { RestrictedNotice } from "@/components/RestrictedNotice";
import { StatusMessage } from "@/components/StatusMessage";
import { CelebrationBadge, StatusBadge } from "@/components/StatusBadge";
import { VisibilityTag } from "@/components/VisibilityTag";
import { buttonVariants } from "@/components/ui/button";
import { Loading } from "@/components/Loading";
import { getAccess, requirePerson } from "@/lib/auth";
import { canEditEvent, canEditMinistry } from "@/lib/domain/access";
import { canDeleteEvent, mayDelete } from "@/lib/domain/deletion";
import {
  formatDateLong,
  formatTime,
  formatTimeRange,
  localDayKey,
  weekdayName,
} from "@/lib/domain/time";
import { songsLine } from "@/lib/domain/songs";
import type { ShareItem } from "@/lib/domain/whatsapp";
import { loadComments } from "@/lib/queries/comments";
import { loadAssignOptions, loadProgramEditor } from "@/lib/queries/programacao";
import { loadShareData } from "@/lib/queries/share";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.nav.program} · ${t.app.name}` };

const secondaryLink = cn(
  buttonVariants({ variant: "outline" }),
  "h-11 border-hairline bg-paper text-[15px] text-ink shadow-none hover:bg-paper-sunk",
);
const sectionTitle = "font-display text-lg leading-6 font-medium";

// One event's program in detail (mockup "Gestão · Programação do evento").
// The back link shows at once; the session, the URL and the queries stream
// in behind this page's own Suspense. Leaders and admin see it; only the
// organizer and admin change it, the others read it.
export default function ProgramEditorPage({
  params,
  searchParams,
}: PageProps<"/gestao/programacao/[eventId]">) {
  return (
    <>
      <BackLink fallbackHref="/gestao/programacao" />
      <Suspense fallback={<Loading />}>
        <Editor params={params} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Editor({ params, searchParams }: PageProps<"/gestao/programacao/[eventId]">) {
  const [person, access, { eventId }, query] = await Promise.all([
    requirePerson(),
    getAccess(),
    params,
    searchParams,
  ]);
  if (!access.canManage) return <RestrictedNotice title={t.gestao.restrictedLeaders} />;
  if (!z.uuid().safeParse(eventId).success) notFound();
  const [data, comments] = await Promise.all([loadProgramEditor(eventId), loadComments(eventId)]);
  if (!data) notFound();

  const { event, items, eventAssignments, team, issues, lines, types, positions } = data;
  const cancelled = event.status === "cancelled";
  const canEdit = canEditEvent(access, event.organizerId, event.fixed);
  const editable = canEdit && !cancelled;
  // Songs belong to the Louvor area and assignments to each ministry,
  // whoever organizes the event.
  const songsEditable = access.editsWorship && !cancelled;
  const assignPositions = cancelled
    ? []
    : positions.filter((g) => canEditMinistry(access, g.ministryId));
  const assign: AssignContext | null =
    assignPositions.length > 0
      ? {
          positions: assignPositions,
          editableMinistryIds: assignPositions.map((g) => g.ministryId),
          canRegister: access.editsPeople,
          options: await loadAssignOptions(event.startsAt),
        }
      : null;
  // "Escalar" for the preacher: the item that needs the sermon position
  // (Mensagem), else the whole event; only when I may staff that position.
  const sermonItem = items.find((item) => item.neededPositionId === lines.sermonPositionId);
  const sermonTarget =
    lines.sermonPositionId &&
    assign?.positions.some((g) => g.positions.some((p) => p.id === lines.sermonPositionId))
      ? sermonItem
        ? {
            itemId: sermonItem.id,
            title: sermonItem.title,
            startsAt: sermonItem.startsAt,
            endsAt: sermonItem.effectiveEndsAt,
            neededPositionId: lines.sermonPositionId,
            assignments: sermonItem.assignments,
          }
        : {
            itemId: null,
            title: t.assign.eventWide,
            startsAt: event.startsAt,
            endsAt: event.endsAt,
            neededPositionId: lines.sermonPositionId,
            assignments: eventAssignments,
          }
      : null;
  // Excluir: an event created by mistake (never a fixed celebration).
  const answeredCount = [...items.flatMap((item) => item.assignments), ...eventAssignments].filter(
    (a) => a.status !== "pending",
  ).length;
  const canDelete = mayDelete(canDeleteEvent(access, event, answeredCount, new Date()));
  const showLines =
    event.isWorship || lines.highlights.message !== null || lines.highlights.worship !== null;

  // "Copiar p/ WhatsApp" and the team's wa.me links (leaders read phones).
  const share = cancelled
    ? null
    : await loadShareData(
        {
          title: event.title,
          startsAt: event.startsAt,
          endsAt: event.endsAt,
          locationName: event.locationName,
          highlights: lines.highlights,
        },
        items.map((item): ShareItem => ({
          position: item.position,
          title: item.title,
          visibility: item.visibility,
          startsAt: item.startsAt,
          songs: songsLine(item.songs.map((song, i) => ({ position: i, ...song }))),
          until: item.endsAt ? t.program.until(formatTime(item.endsAt)) : null,
          people: item.people,
        })),
        team.flatMap((group) => group.people.flatMap((p) => p.assignments)),
      );

  const yourPart = [songsEditable && t.songPicker.songsOnly, assign && t.songPicker.assignOnly]
    .filter(Boolean)
    .join(" ");

  return (
    <>
      <StatusMessage params={query} />
      <header className="flex flex-col gap-1.5">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {event.isWorship && <CelebrationBadge startsAt={event.startsAt} />}
          <span className="text-[13px] leading-[18px] text-stone first-letter:uppercase">
            {formatDateLong(event.startsAt)} ·{" "}
            <span className="tabular">{formatTimeRange(event.startsAt, event.endsAt)}</span>
            {event.seriesId && ` · ${t.programEditor.series}`}
          </span>
        </p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1
            className={cn(
              "font-display text-[32px] leading-[38px] font-medium",
              cancelled && "text-stone line-through",
            )}
          >
            {event.title}
          </h1>
          <VisibilityTag level={event.visibility} on="event" ministryName={event.ministryName} />
        </div>
        {event.locationName && (
          <p className="flex items-center gap-1 text-sm text-stone">
            <MapPin aria-hidden className="size-4 shrink-0" />
            {event.locationName}
          </p>
        )}
        {cancelled && (
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-stone">
            <StatusBadge variant="no">{t.event.cancelled}</StatusBadge>
            {event.cancelReason}
          </p>
        )}
        <div className="mt-2 flex flex-wrap gap-2">
          {event.isWorship && (
            <Link href={`/celebracoes/${event.id}`} className={secondaryLink}>
              {t.programEditor.seeCelebration}
            </Link>
          )}
          {canEdit && (
            <Link href={`/calendario/${event.id}/editar`} className={secondaryLink}>
              {t.programEditor.editEvent}
            </Link>
          )}
          {canEdit && !cancelled && (
            <Link href={`/calendario/${event.id}/cancelar`} className={secondaryLink}>
              {event.fixed ? t.cancelEvent.noCelebration : t.programEditor.cancelEvent}
            </Link>
          )}
          {canEdit && cancelled && (
            <Link
              href={`/calendario/${event.id}/reativar?voltar=${encodeURIComponent(`/gestao/programacao/${event.id}`)}`}
              className={secondaryLink}
            >
              <RotateCcw aria-hidden />
              {t.calendar.reactivate}
            </Link>
          )}
          {share && <CopyWhatsAppButton text={share.text} />}
          {canDelete && (
            <Link
              href={`/calendario/${event.id}/excluir?voltar=${encodeURIComponent("/gestao/programacao")}`}
              className={cn(secondaryLink, "text-wine hover:text-wine")}
            >
              <Trash2 aria-hidden />
              {t.calendar.delete}
            </Link>
          )}
        </div>
      </header>

      {event.fixed && (
        <p className="flex items-start gap-2 text-sm leading-5 text-stone">
          <Repeat aria-hidden className="mt-0.5 size-4 shrink-0" />
          <span>
            <strong className="font-semibold text-ink">{t.programEditor.fixed}</strong> ·{" "}
            {t.programEditor.fixedHint}
          </span>
        </p>
      )}
      {!canEdit && (
        <div className="flex flex-col gap-1 text-sm leading-5 text-stone">
          <p className="flex items-center gap-2">
            <Lock aria-hidden className="size-4 shrink-0" />
            {t.programEditor.readOnly} ·{" "}
            {event.organizerName
              ? t.programEditor.readOnlyBy(event.organizerName)
              : t.programEditor.readOnlyAdmin}
          </p>
          {yourPart && <p>{yourPart}</p>}
        </div>
      )}
      {canEdit && cancelled && (
        <p className="text-sm leading-5 text-stone">{t.programEditor.cancelled}</p>
      )}

      {event.publishedAt === null ? (
        <section className="flex flex-col gap-3 rounded-[12px] border border-hairline bg-paper p-4 sm:flex-row sm:items-center">
          <div className="flex grow flex-col gap-0.5">
            <p className="flex items-center gap-2 text-[15px] leading-[22px] font-semibold">
              <FilePen aria-hidden className="size-4 shrink-0" />
              {t.programEditor.draft}
            </p>
            <p className="text-sm leading-5 text-stone">{t.programEditor.draftHint}</p>
          </div>
          {editable && <PublishProgramButton eventId={event.id} />}
        </section>
      ) : (
        <p className="flex items-center gap-2 text-sm leading-5 text-olive">
          <CircleCheck aria-hidden className="size-4 shrink-0" />
          {t.programEditor.publishedAt(
            formatDateLong(event.publishedAt),
            formatTime(event.publishedAt),
          )}
        </p>
      )}

      {showLines && (
        <LinesEditor
          eventId={event.id}
          lines={lines}
          canEditTheme={!cancelled && (canEdit || access.editsSermon)}
          canEditWorship={!cancelled && (canEdit || access.editsWorship)}
          canAddGroup={!cancelled && access.editsWorship}
          sermonTarget={sermonTarget}
          assign={assign}
          meId={person.id}
        />
      )}

      {/* Side by side only from xl: with the navbar open, the program's
          desktop columns need about 680 px next to the 300 px panel. */}
      <div className="flex flex-col gap-5 xl:flex-row xl:items-start">
        <section aria-labelledby="cronograma" className="flex min-w-0 grow flex-col gap-3">
          <h2 id="cronograma" className={sectionTitle}>
            {t.program.title}
          </h2>
          <ProgramEditor
            eventId={event.id}
            eventStartsAt={event.startsAt}
            items={items}
            editable={editable}
            songsEditable={songsEditable}
            assign={assign}
            types={types}
            positions={positions}
            meId={person.id}
          />
        </section>

        <aside className="flex w-full shrink-0 flex-col gap-5 xl:w-[300px]">
          {!cancelled && (
            <ReadinessPanel issues={issues} weekday={weekdayName(localDayKey(event.startsAt))} />
          )}
          <EventTeam
            eventId={event.id}
            startsAt={event.startsAt}
            endsAt={event.endsAt}
            team={team}
            eventAssignments={eventAssignments}
            assign={assign}
            waLinks={share?.waLinks}
            meId={person.id}
          />
          {(canEdit || data.files.length > 0) && (
            <section
              aria-labelledby="anexos-evento"
              className="flex flex-col gap-3 rounded-[12px] border border-hairline bg-paper p-4"
            >
              <h2 id="anexos-evento" className="font-display text-lg leading-6 font-medium">
                {t.attachments.title}
              </h2>
              <AttachmentsPanel
                parent={{ kind: "event", id: event.id }}
                items={data.files}
                parentVisibility={event.visibility}
                editable={canEdit}
              />
            </section>
          )}
        </aside>
      </div>

      <div className="xl:max-w-[calc(100%-320px)]">
        <CommentsSection
          eventId={event.id}
          comments={comments}
          meId={person.id}
          isAdmin={access.isAdmin}
          now={new Date()}
        />
      </div>
    </>
  );
}
