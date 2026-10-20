import Link from "next/link";
import { ChevronRight, Pin, Zap } from "lucide-react";
import { AudienceTag } from "@/components/AudienceTag";
import { PersonChip } from "@/components/PersonName";
import { publishedAgo } from "@/lib/domain/announcements";
import type { AnnouncementView } from "@/lib/queries/announcements";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

/**
 * One aviso (mockup "Avisos"): the brass dot when it is new to me (the
 * view's one accent), a pin when it is pinned, its title and body (markdown
 * lite, already safe HTML), who it is for, the linked event, who posted it
 * (`PersonChip`) or "Aviso automático", and when.
 */
export function AnnouncementCard({
  item,
  unread,
  meId,
  now,
  className,
}: {
  item: Pick<
    AnnouncementView,
    "display" | "pinned" | "audience" | "targetLabels" | "event" | "source" | "author" | "publishAt"
  >;
  unread: boolean;
  meId: string;
  now: Date;
  className?: string;
}) {
  const { announcements: copy } = t;
  return (
    <article
      className={cn(
        "flex h-full min-w-0 flex-col gap-2 rounded-[12px] border border-hairline bg-paper p-4",
        className,
      )}
    >
      <h3 className="flex items-start gap-2 text-[15px] leading-[22px] font-semibold">
        {unread && (
          <span aria-hidden className="mt-[7px] size-2 shrink-0 rounded-full bg-brass" />
        )}
        {item.pinned && <Pin aria-hidden className="mt-[3px] size-4 shrink-0 text-stone" />}
        <span className="min-w-0">
          {unread && <span className="sr-only">{copy.new}: </span>}
          {item.pinned && <span className="sr-only">{copy.pinned}: </span>}
          {item.display.title}
        </span>
      </h3>
      {item.display.html && (
        <div
          className="markdown-lite text-sm leading-5"
          // Safe: renderMarkdownLite escapes everything typed, then adds its own tags.
          dangerouslySetInnerHTML={{ __html: item.display.html }}
        />
      )}
      <div className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1.5 pt-1">
        <AudienceTag audience={item.audience} targets={item.targetLabels} />
        {item.source === "system" ? (
          <span className="inline-flex items-center gap-1 rounded-[6px] bg-paper-sunk px-2 py-0.5 text-xs leading-4 font-medium text-ink">
            <Zap aria-hidden className="size-3.5" />
            {copy.automatic}
          </span>
        ) : (
          item.author && (
            <PersonChip
              name={item.author.name}
              photoPath={item.author.photoPath}
              isMe={item.author.id === meId}
              size="xs"
            />
          )
        )}
        <span className="text-xs leading-4 font-medium text-stone">
          {publishedAgo(item.publishAt, now)}
        </span>
        {item.event && (
          <Link
            href={item.event.href}
            className="inline-flex min-h-11 items-center gap-0.5 text-sm font-medium text-ink underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-brass sm:ml-auto"
          >
            {item.event.title}
            <ChevronRight aria-hidden className="size-4" />
          </Link>
        )}
      </div>
    </article>
  );
}
