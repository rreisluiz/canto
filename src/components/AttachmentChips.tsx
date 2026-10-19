import { FileText, Image as ImageIcon, Link2, Music2, type LucideIcon } from "lucide-react";
import { attachmentIcon, type AttachmentView } from "@/lib/domain/attachments";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

const icons: Record<ReturnType<typeof attachmentIcon>, LucideIcon> = {
  pdf: FileText,
  image: ImageIcon,
  audio: Music2,
  link: Link2,
};

/** Where an attachment opens: a file through the app (a 60-second signed link), a link at its address. */
export function attachmentHref(item: Pick<AttachmentView, "id" | "kind" | "url">): string {
  return item.kind === "link" && item.url ? item.url : `/anexos/${item.id}`;
}

/**
 * Files and links as chips that open in a new tab (an icon for PDF, image,
 * audio or link, then the label); an audio file also plays right here
 * (`<audio controls>`, loaded only when played). Printed: the labels only,
 * no players.
 */
export function AttachmentChips({
  items,
  className,
}: {
  items: readonly AttachmentView[];
  className?: string;
}) {
  if (items.length === 0) return null;
  const audio = items.filter((item) => attachmentIcon(item) === "audio");
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <ul className="flex flex-wrap gap-x-2 gap-y-3">
        {items.map((item) => {
          const Icon = icons[attachmentIcon(item)];
          return (
            <li key={item.id}>
              {/* The chip looks 32 px tall; ::after grows the touch area to 44 px. */}
              <a
                href={attachmentHref(item)}
                target="_blank"
                rel="noopener noreferrer"
                className="relative inline-flex h-8 max-w-full items-center gap-1.5 rounded-[6px] bg-paper-sunk px-3 text-xs leading-4 font-medium text-ink after:absolute after:inset-x-0 after:-inset-y-1.5 hover:bg-hairline focus-visible:outline-2 focus-visible:outline-brass print:h-auto print:bg-transparent print:px-0"
              >
                <Icon aria-hidden className="size-3.5 shrink-0 text-stone print:hidden" />
                <span className="truncate">{item.label}</span>
                <span className="sr-only"> {t.common.opensInNewTab}</span>
              </a>
            </li>
          );
        })}
      </ul>
      {audio.map((item) => (
        // Labelled by its name; loads nothing until played.
        <audio
          key={item.id}
          controls
          preload="none"
          src={`/anexos/${item.id}`}
          aria-label={item.label}
          className="no-print h-10 w-full max-w-md"
        />
      ))}
    </div>
  );
}
