import Link from "next/link";
import { FileText, Lock, MonitorPlay, Pencil, Printer } from "lucide-react";
import { AttachmentsPanel } from "@/components/AttachmentsPanel";
import { CommentsSection } from "@/components/CommentsSection";
import { CopyWhatsAppButton } from "@/components/CopyWhatsAppButton";
import { Empty, Facts, LinkButton, Mark, Notice, SectionTitle, textLink } from "@/components/kit";
import { PeopleNames } from "@/components/PersonName";
import { canEditMinistry, type Access } from "@/lib/domain/access";
import { canDeleteEvent, mayDelete } from "@/lib/domain/deletion";
import { songsLine } from "@/lib/domain/songs";
import { formatTime } from "@/lib/domain/time";
import type { ShareItem } from "@/lib/domain/whatsapp";
import { loadComments } from "@/lib/queries/comments";
import type { ProgramEditorData } from "@/lib/queries/programacao";
import { loadShareData, type ShareData } from "@/lib/queries/share";
import { t } from "@/i18n/pt-BR";
import { DayDetails } from "./DayDetails";
import { DayTeams } from "./DayTeams";
import { loadCoordinators, type Day } from "./loadDay";
import { LiveStrip } from "@/components/LiveProgram";
import { ProgramState } from "@/components/StateBar";
import { contextOf, SaturdayHead } from "./SaturdayHead";
import { TeamMessages } from "./TeamMessages";

const copy = t.saturday;

/** The day as a WhatsApp message, with everyone on duty. */
export function shareDay(data: ProgramEditorData): Promise<ShareData> {
  const { event, items, lines, team } = data;
  return loadShareData(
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
}

/** "Sede, tom E" */
const songText = (song: { title: string; key: string | null }) =>
  [song.title, song.key && copy.songKey(song.key)].filter(Boolean).join(", ");

/**
 * The whole Saturday on one page: whoever builds one part sees all the
 * others (docs/PRODUCT.md), and each part says who edits it.
 */
export async function SaturdayView({ day, access }: { day: Day; access: Access }) {
  const { data, teams, points, options, canEdit, editable, songsEditable } = day;
  const { event, items, lines } = data;
  const cancelled = event.status === "cancelled";
  const mayMessage = !cancelled && (editable || access.editsSermon);
  const mayWorship = !cancelled && (editable || access.editsWorship);
  const [share, comments, leaders] = await Promise.all([
    cancelled ? null : shareDay(data),
    loadComments(event.id),
    editable ? loadCoordinators() : [],
  ]);
  const answered = data.team
    .flatMap((group) => group.people.flatMap((p) => p.assignments))
    .filter((a) => a.status !== "pending").length;
  const canDelete = mayDelete(canDeleteEvent(access, event, answered, new Date()));
  const ministries = data.ministries.map(({ id, name }) => ({ id, name }));
  const facts = contextOf(data);
  const back = encodeURIComponent(`/gestao/sabado/${event.id}`);

  return (
    <>
      <SaturdayHead data={data}>
        {share && <CopyWhatsAppButton text={share.text} label={copy.copy} />}
        {items.length > 0 && (
          <LinkButton href={`/celebracoes/${event.id}/folha?para=equipe`}>
            <Printer aria-hidden />
            {t.sheet.open}
          </LinkButton>
        )}
        {!cancelled && items.length > 0 && (
          <LinkButton href={`/ao-vivo/${event.id}`}>
            <MonitorPlay aria-hidden />
            {t.live.open}
          </LinkButton>
        )}
        {event.isWorship && (mayMessage || mayWorship) && (
          <DayDetails
            key={`${lines.theme}|${lines.passage}|${lines.seriesId}|${lines.groupId}|${lines.formatId}|${event.coordinatorId}`}
            eventId={event.id}
            lines={lines}
            coordinatorId={event.coordinatorId}
            leaders={leaders}
            can={{
              message: mayMessage,
              worship: mayWorship,
              coordinator: editable,
              addGroup: access.editsWorship,
            }}
          />
        )}
        {(editable || songsEditable) && (
          <LinkButton href={`/gestao/programacao/${event.id}`} variant="default">
            <Pencil aria-hidden />
            {editable ? copy.build : copy.buildSongs}
          </LinkButton>
        )}
      </SaturdayHead>
      <ProgramState
        event={{ ...event, published: event.publishedAt !== null }}
        open={points.filter((point) => !point.ok).length}
      />
      {!cancelled && (
        <LiveStrip
          items={items.map(({ id, title, position, startsAt, endsAt, effectiveEndsAt }) => ({
            id, title, position, startsAt, endsAt, effectiveEndsAt,
          }))}
          startsAt={event.startsAt}
          endsAt={event.endsAt}
          now={new Date()}
        />
      )}

      {event.isWorship && <Facts items={facts} className="mt-4 justify-between" />}
      {event.notes && (
        <Notice tone="note" icon={FileText} className="mt-4">
          <p className="whitespace-pre-line">
            <b>{copy.leadershipNote}</b> {event.notes}
          </p>
        </Notice>
      )}

      <div className="mt-8 grid gap-x-10 gap-y-12 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-12">
          <section aria-labelledby="programa">
            <SectionTitle id="programa" line>
              {copy.program}
            </SectionTitle>
            {items.length === 0 ? (
              <div className="mt-4">
                <Empty>{copy.emptyProgram}</Empty>
              </div>
            ) : (
              <ol>
                {items.map((item) => (
                  <li
                    key={item.id}
                    className="grid grid-cols-[62px_minmax(0,1fr)] gap-x-5 border-b border-line py-3.5 last:border-b-0 sm:grid-cols-[76px_minmax(0,1fr)_auto]"
                  >
                    <span className="tabular font-extrabold">{formatTime(item.startsAt)}</span>
                    <div className="min-w-0">
                      <p className="font-bold">{item.title}</p>
                      {item.songs.length > 0 && (
                        <p className="text-sm text-soft">{item.songs.map(songText).join("; ")}</p>
                      )}
                      {item.people.length > 0 && (
                        <p className="text-sm text-soft">
                          <PeopleNames people={item.people} meId={access.personId} />
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-start gap-x-4 max-sm:col-start-2 max-sm:mt-1">
                      {item.visibility === "team" && (
                        <Mark tone="soft" icon={Lock}>
                          {copy.onlyTeam}
                        </Mark>
                      )}
                      {item.missingSong &&
                        (songsEditable ? (
                          <Link
                            href={`/gestao/programacao/${event.id}?musica=${item.id}`}
                            className={textLink}
                          >
                            <Mark tone="danger">{copy.missingSong}</Mark>
                            {copy.chooseSong}
                          </Link>
                        ) : (
                          <Mark tone="danger">{copy.missingSong}</Mark>
                        ))}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
          <TeamMessages
            eventId={event.id}
            messages={data.messages}
            from={ministries.filter((m) => canEditMinistry(access, m.id))}
            to={ministries}
            meId={access.personId}
            isAdmin={access.isAdmin}
            write={!cancelled}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-10">
          <section aria-labelledby="equipes">
            <SectionTitle id="equipes" className="pb-3">
              {copy.teams}
            </SectionTitle>
            <DayTeams
              eventId={event.id}
              teams={teams}
              options={options}
              canRegister={access.editsPeople}
              meId={access.personId}
              facts={event.isWorship ? facts : undefined}
              leads={access.leads}
            />
          </section>
          {event.coordinatorName ? (
            <p className="text-soft">{copy.coordination(event.coordinatorName)}</p>
          ) : (
            event.fixed && <p className="text-soft">{copy.anyLeader}</p>
          )}
          {(editable || data.files.length > 0) && (
            <section aria-labelledby="arquivos">
              <SectionTitle id="arquivos" className="pb-3">
                {t.attachments.title}
              </SectionTitle>
              <AttachmentsPanel
                parent={{ kind: "event", id: event.id }}
                items={data.files}
                parentVisibility={event.visibility}
                editable={editable}
              />
            </section>
          )}
          <nav aria-label={copy.eventActions} className="flex flex-wrap gap-x-6 border-t border-line pt-2">
            {event.isWorship && (
              <Link href={`/celebracoes/${event.id}`} className={textLink}>
                {copy.seePublic}
              </Link>
            )}
            {canEdit && !cancelled && (
              <>
                <Link href={`/calendario/${event.id}/editar`} className={textLink}>
                  {copy.editEvent}
                </Link>
                <Link href={`/calendario/${event.id}/cancelar`} className={textLink}>
                  {event.fixed ? t.cancelEvent.noCelebration : copy.cancelEvent}
                </Link>
              </>
            )}
            {canEdit && cancelled && (
              <Link href={`/calendario/${event.id}/reativar?voltar=${back}`} className={textLink}>
                {copy.reactivate}
              </Link>
            )}
            {canDelete && (
              <Link
                href={`/calendario/${event.id}/excluir?voltar=${encodeURIComponent("/gestao/celebracoes")}`}
                className={`${textLink} text-danger`}
              >
                {copy.deleteEvent}
              </Link>
            )}
          </nav>
        </div>
      </div>
      <div className="mt-12 max-w-[860px]">
        <CommentsSection
          eventId={event.id}
          comments={comments}
          meId={access.personId}
          isAdmin={access.isAdmin}
          now={new Date()}
        />
      </div>
    </>
  );
}
