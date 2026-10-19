import { CircleCheck, Clock, EyeOff, Minus, type LucideIcon } from "lucide-react";
import { AnnouncementCard } from "@/components/AnnouncementCard";
import { AnnouncementRowActions } from "@/components/AnnouncementRowActions";
import type { AnnouncementState } from "@/lib/domain/announcements";
import { formatDateLong, formatShortDate, formatTime } from "@/lib/domain/time";
import type { EditorAnnouncement } from "@/lib/queries/announcement-editor";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

const states: Record<AnnouncementState, { icon: LucideIcon; className: string }> = {
  published: { icon: CircleCheck, className: "bg-olive-tint text-olive" },
  scheduled: { icon: Clock, className: "bg-amber-tint text-amber" },
  expired: { icon: Minus, className: "bg-paper-sunk text-stone" },
  hidden: { icon: EyeOff, className: "bg-paper-sunk text-stone" },
};

function StateChip({ item, now }: { item: EditorAnnouncement; now: Date }) {
  const { icon: Icon, className } = states[item.state];
  const label =
    item.state === "scheduled"
      ? t.avisosEditor.states.scheduled(`${formatDateLong(item.publishAt)}, ${formatTime(item.publishAt)}`)
      : t.avisosEditor.states[item.state];
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-[6px] px-2 py-0.5 text-xs leading-4 font-medium",
          className,
        )}
      >
        <Icon aria-hidden className="size-3.5" />
        {label}
      </span>
      {item.expiresAt && item.state === "published" && (
        <span className="text-xs leading-4 text-stone">
          {t.avisosEditor.expires(formatShortDate(item.expiresAt, now))}
        </span>
      )}
    </span>
  );
}

/**
 * Mídia › Avisos for its editors: every aviso, the newest first, each with
 * its state (Publicado, Agendado para…, Expirado, Oculto: icon + word), the
 * card as members see it, and its actions (Editar, Ocultar, Fixar,
 * Excluir; automatic ones are only hidden or pinned).
 */
export function AnnouncementAdminList({
  items,
  meId,
  now,
}: {
  items: EditorAnnouncement[];
  meId: string;
  now: Date;
}) {
  if (items.length === 0) {
    return (
      <p className="max-w-2xl rounded-[12px] border border-hairline bg-paper p-4 text-[15px] leading-[22px] text-stone">
        {t.avisosEditor.empty}
      </p>
    );
  }
  return (
    <ul className="stagger grid gap-x-3 gap-y-5 md:grid-cols-2 2xl:grid-cols-3">
      {items.map((item) => (
        <li key={item.id} className="flex flex-col gap-2">
          <StateChip item={item} now={now} />
          <AnnouncementCard
            item={item}
            unread={false}
            meId={meId}
            now={now}
            className={cn(item.state !== "published" && "bg-paper-sunk/40")}
          />
          <AnnouncementRowActions
            id={item.id}
            title={item.display.title}
            manual={item.source === "manual"}
            hidden={item.hiddenAt !== null}
            pinned={item.pinned}
          />
        </li>
      ))}
    </ul>
  );
}
