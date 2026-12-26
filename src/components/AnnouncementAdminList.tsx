import { CircleCheck, Clock, EyeOff, Minus, type LucideIcon } from "lucide-react";
import { AnnouncementCard } from "@/components/AnnouncementCard";
import { AnnouncementRowActions } from "@/components/AnnouncementRowActions";
import type { AnnouncementState } from "@/lib/domain/announcements";
import { formatDateLong, formatShortDate, formatTime } from "@/lib/domain/time";
import type { EditorAnnouncement } from "@/lib/queries/announcement-editor";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

const states: Record<AnnouncementState, { icon: LucideIcon; className: string }> = {
  published: { icon: CircleCheck, className: "bg-ok-tint text-ok" },
  scheduled: { icon: Clock, className: "bg-warn-tint text-warn" },
  expired: { icon: Minus, className: "bg-sunken text-soft" },
  hidden: { icon: EyeOff, className: "bg-sunken text-soft" },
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
          "inline-flex items-center gap-1 rounded-sm px-2 py-0.5 text-xs  font-medium",
          className,
        )}
      >
        <Icon aria-hidden className="size-3.5" />
        {label}
      </span>
      {item.expiresAt && item.state === "published" && (
        <span className="text-xs text-soft">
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
      <p className="max-w-2xl rounded-lg border border-line bg-surface p-4 text-base text-soft">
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
            now={now}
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
