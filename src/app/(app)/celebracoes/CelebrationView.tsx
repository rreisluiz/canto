import Link from "next/link";
import { FilePen, MapPin, Pencil, RotateCcw } from "lucide-react";
import { AnswerButtons } from "@/components/AnswerButtons";
import { MyAssignmentCard } from "@/components/MyAssignmentCard";
import { PrintButton } from "@/components/PrintButton";
import { ProgramTimeline } from "@/components/ProgramTimeline";
import { CopyWhatsAppButton } from "@/components/CopyWhatsAppButton";
import { HighlightLines } from "@/components/HighlightLines";
import { AttachmentChips } from "@/components/AttachmentChips";
import { SongRow } from "@/components/SongRow";
import { CelebrationBadge, StatusBadge } from "@/components/StatusBadge";
import { TeamList } from "@/components/TeamList";
import { buttonVariants } from "@/components/ui/button";
import type { Person } from "@/lib/auth";
import { answerOptions, canAnswer } from "@/lib/domain/assignments";
import { atLocalTime, formatDayMonth, formatTimeRange } from "@/lib/domain/time";
import type { Celebration } from "@/lib/queries/celebration";
import type { ShareData } from "@/lib/queries/share";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

const emptyCard =
  "rounded-[12px] border border-hairline bg-paper p-4 text-[15px] leading-[22px] text-stone";
const sectionTitle = "font-display text-lg leading-6 font-medium break-after-avoid";

/**
 * One celebration: header, "Você está escalado", Cronograma with Agora / A
 * seguir, Equipe escalada and Músicas do dia, on /celebracoes/[id] (opened
 * from the Celebrações list, the calendar or Minhas escalas). `agora` is
 * the dev-only `?agora=HH:MM`; `canEdit` shows "Editar programação"
 * (`canEditProgram`); `canReactivate` shows "Reativar" on a cancelled one
 * (`canEditEvent`). While the program
 * is a rascunho, people who may see it (`canViewProgram`, `programVisible`)
 * get a "Rascunho" banner; the others see "Programação em preparação"
 * instead of Cronograma, Equipe and Músicas.
 */
export function CelebrationView({
  celebration,
  person,
  agora,
  canEdit,
  canReactivate = false,
  programVisible,
  share = null,
}: {
  celebration: Celebration;
  person: Person;
  agora: string | string[] | undefined;
  canEdit: boolean;
  canReactivate?: boolean;
  programVisible: boolean;
  /** Leaders: "Copiar p/ WhatsApp" and the team's wa.me links. */
  share?: ShareData | null;
}) {
  const { event, mine } = celebration;
  const cancelled = event.status === "cancelled";
  const draft = celebration.programPublishedAt === null;

  // Dev only: ?agora=10:05 pretends it is 10:05 on the celebration's day.
  const pretendNow =
    process.env.NODE_ENV !== "production" && typeof agora === "string"
      ? atLocalTime(event.startsAt, agora)
      : null;
  const now = pretendNow ?? new Date();

  const mineCard = mine.length > 0 && (
    <MyAssignmentCard mine={mine}>
      {/* The real time, not ?agora: answering closes when the event ends. */}
      {canAnswer(event, new Date()) && (
        <AnswerButtons eventId={event.id} {...answerOptions(mine.map((a) => a.status))} />
      )}
    </MyAssignmentCard>
  );

  // A fragment: its parts are items of the page's flex column.
  return (
    <>
      <header className="flex flex-col gap-1.5">
        <p className="flex items-center gap-2">
          <CelebrationBadge startsAt={event.startsAt} />
          <span className="tabular text-[13px] leading-[18px] text-stone">
            {formatDayMonth(event.startsAt)} · {formatTimeRange(event.startsAt, event.endsAt)}
          </span>
        </p>
        <h1
          className={cn(
            "font-display text-[32px] leading-[38px] font-medium",
            cancelled && "text-stone line-through",
          )}
        >
          {event.title}
        </h1>
        {event.locationName && (
          <p className="flex items-center gap-1 text-sm text-stone">
            <MapPin aria-hidden className="size-4 shrink-0" />
            {event.locationName}
          </p>
        )}
        {event.highlights && (
          <HighlightLines
            highlights={event.highlights}
            meId={person.id}
            className="text-[15px] leading-[22px]"
          />
        )}
        {cancelled && (
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-stone">
            <StatusBadge variant="no">{t.event.cancelled}</StatusBadge>
            {event.cancelReason}
          </p>
        )}
        <div className="mt-2 flex flex-wrap gap-2">
          {programVisible && <PrintButton />}
          {share && <CopyWhatsAppButton text={share.text} />}
          {canEdit && (
            <Link
              href={`/gestao/programacao/${event.id}`}
              className={cn(
                buttonVariants({ variant: "outline" }),
                "no-print h-11 bg-paper text-[15px] shadow-none",
              )}
            >
              <Pencil aria-hidden />
              {t.gestao.editProgram}
            </Link>
          )}
          {cancelled && canReactivate && (
            <Link
              href={`/calendario/${event.id}/reativar?voltar=${encodeURIComponent(`/celebracoes/${event.id}`)}`}
              className={cn(
                buttonVariants({ variant: "outline" }),
                "no-print h-11 bg-paper text-[15px] shadow-none",
              )}
            >
              <RotateCcw aria-hidden />
              {t.calendar.reactivate}
            </Link>
          )}
        </div>
      </header>

      {!programVisible && mineCard}

      {draft && !programVisible && (
        <section className="flex flex-col gap-1 rounded-[12px] border border-hairline bg-paper p-4">
          <h2 className="font-display text-lg leading-6 font-medium">
            {t.celebrations.inPreparation}
          </h2>
          <p className="text-[15px] leading-[22px] text-stone">
            {t.celebrations.inPreparationHint}
          </p>
        </section>
      )}
      {draft && programVisible && (
        <p className="no-print flex items-start gap-2 rounded-[12px] border border-hairline bg-paper-sunk p-4 text-sm leading-5">
          <FilePen aria-hidden className="mt-0.5 size-4 shrink-0" />
          <span>
            <strong className="font-semibold">{t.celebrations.draft}</strong> ·{" "}
            {t.celebrations.draftHint}
          </span>
        </p>
      )}

      {programVisible && (
        <ProgramSections
          celebration={celebration}
          person={person}
          pretendNow={pretendNow}
          now={now}
          waLinks={share?.waLinks}
          mineCard={mineCard}
        />
      )}
    </>
  );
}

/**
 * Cronograma, Equipe escalada and Músicas do dia, with my assignment card.
 * Phones and print: one column (my card, Cronograma, Equipe, Músicas).
 * Desktop: the Cronograma on the left, the rest on the right; the side
 * column is `contents` on phones, so its parts take their place by `order`.
 */
function ProgramSections({
  celebration: { event, items, team, setlist, files },
  person,
  pretendNow,
  now,
  waLinks,
  mineCard,
}: {
  celebration: Celebration;
  person: Person;
  pretendNow: Date | null;
  now: Date;
  waLinks?: Record<string, string>;
  mineCard: React.ReactNode;
}) {
  const cancelled = event.status === "cancelled";
  return (
    <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-start lg:gap-8 print:flex">
      <section
        aria-labelledby="cronograma"
        className="order-2 flex flex-col gap-3 lg:order-none print:order-none"
      >
        <h2 id="cronograma" className={sectionTitle}>
          {t.program.title}
        </h2>
        {items.length > 0 ? (
          <ProgramTimeline
            // A new ?agora=… starts a new clock instead of keeping the old one.
            key={pretendNow?.toISOString() ?? "live"}
            items={items}
            eventStartsAt={event.startsAt}
            now={now}
            live={!pretendNow}
            highlight={!cancelled}
            meId={person.id}
          />
        ) : (
          <p className={emptyCard}>{t.program.empty}</p>
        )}
      </section>

      <div className="contents lg:flex lg:flex-col lg:gap-6 print:contents">
        {mineCard && <div className="order-1 lg:order-none">{mineCard}</div>}
        <section aria-labelledby="equipe" className="order-3 flex flex-col gap-3 lg:order-none">
          <h2 id="equipe" className={sectionTitle}>
            {t.team.title}
          </h2>
          {team.length > 0 ? (
            <TeamList groups={team} meId={person.id} waLinks={waLinks} />
          ) : (
            <p className={emptyCard}>{t.team.empty}</p>
          )}
        </section>

        <section aria-labelledby="musicas" className="order-4 flex flex-col gap-3 lg:order-none">
          <h2 id="musicas" className={sectionTitle}>
            {t.songs.title}
          </h2>
          {setlist.length > 0 ? (
            <ol className="stagger rounded-[12px] border border-hairline bg-paper">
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
          ) : (
            <p className={emptyCard}>{t.songs.empty}</p>
          )}
        </section>

        {files.length > 0 && (
          <section aria-labelledby="anexos" className="order-5 flex flex-col gap-3 lg:order-none">
            <h2 id="anexos" className={sectionTitle}>
              {t.attachments.title}
            </h2>
            <div className="rounded-[12px] border border-hairline bg-paper p-4">
              <AttachmentChips items={files} />
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
