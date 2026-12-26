import { FilePen, MonitorPlay, Pencil, Printer, RotateCcw } from "lucide-react";
import { AnswerButtons } from "@/components/AnswerButtons";
import { AttachmentChips } from "@/components/AttachmentChips";
import { CelebrationBand } from "@/components/CelebrationBand";
import { CopyWhatsAppButton } from "@/components/CopyWhatsAppButton";
import { preacherLine, themeOf } from "@/components/EventRow";
import {
  BigDay,
  Empty,
  LinkButton,
  Mark,
  MyPart,
  Notice,
  SectionTitle,
} from "@/components/kit";
import { EpopeiaMark } from "@/components/Logo";
import { MinistryGuidelines } from "@/components/MinistryGuidelines";
import { ProgramTimeline } from "@/components/ProgramTimeline";
import { SongRow } from "@/components/SongRow";
import { TeamList } from "@/components/TeamList";
import type { Person } from "@/lib/auth";
import { answerOptions, canAnswer, combinedStatus, groupTeamByMinistry } from "@/lib/domain/assignments";
import { cantoOf } from "@/lib/domain/canto";
import { atLocalTime, formatDateLong, formatTime } from "@/lib/domain/time";
import type { Celebration } from "@/lib/queries/celebration";
import type { ShareData } from "@/lib/queries/share";
import { t } from "@/i18n/pt-BR";

/**
 * One celebration for who takes part: the band (Agora / A seguir while it
 * happens; the day, the theme and my part any other time), then Programação
 * and Equipe escalada, Músicas do dia. `agora` is the dev-only
 * `?agora=HH:MM`. While the program is a rascunho, people outside the team
 * read "Programação em preparação" instead (`programVisible`).
 */
export function CelebrationView({
  celebration,
  person,
  agora,
  canEdit,
  canReactivate = false,
  mayFollow = false,
  programVisible,
  share = null,
}: {
  celebration: Celebration;
  person: Person;
  agora: string | string[] | undefined;
  canEdit: boolean;
  canReactivate?: boolean;
  /** Leaders open the live screen; who serves that day does too. */
  mayFollow?: boolean;
  programVisible: boolean;
  /** Leaders: "Copiar p/ WhatsApp" and the team's wa.me links. */
  share?: ShareData | null;
}) {
  const { event, mine, items, team, setlist, files } = celebration;
  const cancelled = event.status === "cancelled";
  const draft = celebration.programPublishedAt === null;

  // Dev only: ?agora=10:05 pretends it is 10:05 on the celebration's day.
  const pretendNow =
    process.env.NODE_ENV !== "production" && typeof agora === "string"
      ? atLocalTime(event.startsAt, agora)
      : null;
  const now = pretendNow ?? new Date();
  const theme = themeOf(event);
  const canto = cantoOf(event.startsAt);
  const worship = event.highlights?.worship;
  const jobs = [...new Set(mine.map((a) => a.position.name))].join(", ");
  const facts = [
    preacherLine(event),
    worship && t.event.worshipWith([worship.group, worship.format].filter(Boolean).join(", ")),
    `${formatTime(event.startsAt)}${event.locationName ? `, ${event.locationName}` : ""}`,
  ].filter(Boolean);

  return (
    <>
      {/* On paper the band is a plain heading. */}
      <header className="mb-3 hidden print:block">
        <h1 className="text-section font-extrabold">{theme ?? event.title}</h1>
        <p className="first-letter:uppercase">
          {formatDateLong(event.startsAt)}. {facts.join(". ")}.
        </p>
      </header>
      <CelebrationBand
        key={pretendNow?.toISOString() ?? "live"}
        items={items}
        startsAt={event.startsAt}
        endsAt={event.endsAt}
        now={now}
        live={!pretendNow}
        active={!cancelled && programVisible}
        heading={
          <h1 className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
            <span className="font-display text-[2rem] leading-tight">{theme ?? event.title}</span>
            <span className="text-sm font-semibold first-letter:uppercase">
              {formatDateLong(event.startsAt)}
            </span>
          </h1>
        }
      >
        <div className="flex flex-wrap items-start gap-x-14 gap-y-7">
          <BigDay
            date={event.startsAt}
            s={105}
            S={150}
            className="text-white"
            captionClassName="text-base text-band-label"
          />
          <div className="min-w-0 flex-1 basis-72">
            <h1 className="nm" style={{ "--s": 54, "--S": 78 } as React.CSSProperties}>
              {theme ?? event.title}
            </h1>
            {canto && <p className="mt-2 font-display text-sm text-band-label">{t.kit.canto(canto)}</p>}
            {cancelled ? (
              <p className="mt-3 font-bold">
                {t.event.cancelled}
                {event.cancelReason && `: ${event.cancelReason}`}
              </p>
            ) : (
              <p className="mt-3 max-w-prose">{facts.join(". ")}.</p>
            )}
            {mine.length > 0 && (
              <div className="mt-5 flex flex-col items-start gap-4">
                <span className="flex flex-wrap items-center gap-4">
                  <MyPart>{t.event.youAre(jobs)}</MyPart>
                  {combinedStatus(mine.map((a) => a.status)) !== "pending" && (
                    <span className="text-sm font-bold">
                      {combinedStatus(mine.map((a) => a.status)) === "confirmed"
                        ? t.mySchedules.youConfirmed
                        : t.mySchedules.youDeclined}
                    </span>
                  )}
                </span>
                {/* The real time, not ?agora: answering closes when the event ends. */}
                {canAnswer(event, new Date()) && mine.some((a) => a.status === "pending") && (
                  <AnswerButtons
                    eventId={event.id}
                    onBand
                    {...answerOptions(mine.map((a) => a.status))}
                  />
                )}
              </div>
            )}
          </div>
        </div>
      </CelebrationBand>

      <div className="no-print my-6 flex flex-wrap items-center gap-3 empty:hidden">
        {programVisible && items.length > 0 && (
          <LinkButton href={`/celebracoes/${event.id}/folha`}>
            <Printer aria-hidden />
            {t.sheet.open}
          </LinkButton>
        )}
        {!cancelled && items.length > 0 && (mayFollow || mine.length > 0) && (
          <LinkButton href={`/ao-vivo/${event.id}`}>
            <MonitorPlay aria-hidden />
            {t.live.open}
          </LinkButton>
        )}
        {share && <CopyWhatsAppButton text={share.text} />}
        {canEdit && (
          <LinkButton href={`/gestao/programacao/${event.id}`}>
            <Pencil aria-hidden />
            {t.gestao.editProgram}
          </LinkButton>
        )}
        {cancelled && canReactivate && (
          <LinkButton
            href={`/calendario/${event.id}/reativar?voltar=${encodeURIComponent(`/celebracoes/${event.id}`)}`}
          >
            <RotateCcw aria-hidden />
            {t.calendar.reactivate}
          </LinkButton>
        )}
        {draft && programVisible && (
          <Mark tone="warn" icon={FilePen}>
            {t.celebrations.draft}: {t.celebrations.draftHint}
          </Mark>
        )}
      </div>

      {!programVisible ? (
        <Notice tone="papyrus" className="mt-8">
          <h2 className="font-bold">{t.celebrations.inPreparation}</h2>
          <p>{t.celebrations.inPreparationHint}</p>
        </Notice>
      ) : (
        <div className="mt-8 grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] print:mt-2 print:grid-cols-2 print:gap-8">
          <section aria-labelledby="cronograma">
            <SectionTitle id="cronograma" className="mb-3">
              {t.program.heading}
            </SectionTitle>
            {items.length > 0 ? (
              <>
                <ProgramTimeline
                  key={pretendNow?.toISOString() ?? "live"}
                  items={items}
                  eventStartsAt={event.startsAt}
                  now={now}
                  live={!pretendNow}
                  highlight={!cancelled}
                  meId={person.id}
                />
                {/* The template usually ends with its own "Fim da celebração" item. */}
                {items.every((item) => item.startsAt < event.endsAt) && (
                <p className="mt-3 flex items-center gap-5 pl-1">
                  <EpopeiaMark className="h-[40px] w-[32px] text-primary" dots="fill-gold" />
                  <span>
                    <b className="tabular mr-3">{formatTime(event.endsAt)}</b>
                    {t.program.end}
                  </span>
                </p>
                )}
              </>
            ) : (
              <Empty>{t.program.empty}</Empty>
            )}
          </section>
          <div className="flex flex-col gap-12">
            <section aria-labelledby="equipe">
              <SectionTitle id="equipe" className="pb-3">
                {t.team.title}
              </SectionTitle>
              {team.length > 0 ? (
                <TeamList groups={team} meId={person.id} waLinks={share?.waLinks} answers={share !== null} />
              ) : (
                <Empty>{t.team.empty}</Empty>
              )}
            </section>
            {setlist.length > 0 && (
              <section aria-labelledby="musicas">
                <SectionTitle id="musicas" className="pb-3">
                  {t.songs.title}
                </SectionTitle>
                <ol>
                  {setlist.map((entry) => (
                    <SongRow
                      key={entry.number}
                      number={entry.number}
                      title={entry.title}
                      meta={entry.meta}
                      links={entry.links}
                      files={entry.files}
                      songKey={entry.key}
                    />
                  ))}
                </ol>
              </section>
            )}
            {mine.length > 0 && (
              <div className="no-print">
                <MinistryGuidelines
                  ministries={groupTeamByMinistry(mine).map((group) => group.ministry)}
                />
              </div>
            )}
            {files.length > 0 && (
              <section aria-labelledby="anexos">
                <SectionTitle id="anexos" className="pb-3">
                  {t.attachments.title}
                </SectionTitle>
                <AttachmentChips items={files} />
              </section>
            )}
          </div>
        </div>
      )}
    </>
  );
}

