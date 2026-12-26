import Link from "next/link";
import { Bell, Pin } from "lucide-react";
import { Mark, textLink } from "@/components/kit";
import { publishedAgo } from "@/lib/domain/announcements";
import { formatDayMonth } from "@/lib/domain/time";
import type { AnnouncementView } from "@/lib/queries/announcements";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

/**
 * One aviso: its title with "Novo" (on gold paper) or "Fixado", its text
 * (markdown lite, already safe HTML), who it is for and when, and the event
 * it is about.
 */
export function AnnouncementCard({
  item,
  unread,
  now,
}: {
  item: Pick<
    AnnouncementView,
    "display" | "pinned" | "audience" | "targetLabels" | "event" | "source" | "author" | "publishAt" | "expiresAt"
  >;
  unread: boolean;
  now: Date;
}) {
  const { announcements: copy } = t;
  const who =
    item.source === "system"
      ? copy.automaticShort
      : item.audience === "targeted"
        ? item.targetLabels.join(", ")
        : item.author?.name;
  const line = [who, publishedAgo(item.publishAt, now)].filter(Boolean).join(", ");
  return (
    <article className={cn("py-5", unread && "rounded-lg bg-note px-5")}>
      <h3 className="flex flex-wrap items-center gap-x-3 gap-y-1 font-bold">
        {item.display.title}
        {unread && (
          <Mark tone="ok" icon={Bell}>
            {copy.new}
          </Mark>
        )}
        {item.pinned && (
          <Mark tone="soft" icon={Pin}>
            {copy.pinned}
          </Mark>
        )}
      </h3>
      {item.display.html && (
        <div
          className="markdown-lite mt-1"
          // Safe: renderMarkdownLite escapes everything typed, then adds its own tags.
          dangerouslySetInnerHTML={{ __html: item.display.html }}
        />
      )}
      <p className="mt-1.5 text-sm text-soft">
        <span className="inline-block first-letter:uppercase">{line}</span>
        {item.expiresAt && item.source === "manual" && `. ${copy.until(formatDayMonth(item.expiresAt))}`}
      </p>
      {item.event && (
        <Link href={item.event.href} className={cn(textLink, "text-sm")}>
          {item.event.title}
        </Link>
      )}
    </article>
  );
}
