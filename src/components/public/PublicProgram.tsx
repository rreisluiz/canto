import { AttachmentChips } from "@/components/AttachmentChips";
import { formatTime } from "@/lib/domain/time";
import type { PublicItem } from "@/lib/queries/agenda";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

/** The public program on its line of dots: hours, items, songs. Never people. */
export function PublicProgram({
  items,
  detailed = false,
  className,
}: {
  items: readonly PublicItem[];
  /** The celebration's own page: keys and files too. */
  detailed?: boolean;
  className?: string;
}) {
  return (
    <ol className={className}>
      {items.map((item, i) => (
        <li key={item.id} className="grid grid-cols-[64px_14px_minmax(0,1fr)] gap-x-4">
          <time className="tabular font-extrabold">{formatTime(item.startsAt)}</time>
          <span aria-hidden className="relative">
            <i className="absolute top-2 left-0.5 size-2.5 rounded-full bg-primary" />
            {i < items.length - 1 && (
              <i className="absolute top-3 -bottom-2 left-1.5 w-0.5 bg-primary/30" />
            )}
          </span>
          <div className={cn(i < items.length - 1 && "pb-5")}>
            <b>{item.title}</b>
            {item.songs.length > 0 && (
              <span className="block text-sm text-soft">
                {item.songs
                  .map((song) =>
                    detailed && song.key ? t.publicPages.songKey(song.title, song.key) : song.title,
                  )
                  .join(", ")}
              </span>
            )}
            {detailed && <AttachmentChips items={item.files} className="mt-2" />}
          </div>
        </li>
      ))}
    </ol>
  );
}
