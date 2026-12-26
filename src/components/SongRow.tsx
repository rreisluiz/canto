import { AttachmentChips } from "@/components/AttachmentChips";
import { SongLinkChips } from "@/components/SongLinkChips";
import type { AttachmentView } from "@/lib/domain/attachments";
import type { SongLink } from "@/lib/domain/types";
import { t } from "@/i18n/pt-BR";

/**
 * One song of "Músicas do dia": number, title, meta line (stone), its files
 * (this day's first, then the repertoire's; audio plays here) and the
 * song's links as chips, and the key in a bordered box on the right. Links
 * are not printed (a URL is useless on paper); files print their labels.
 */
export function SongRow({
  number,
  title,
  meta,
  links,
  files = [],
  songKey,
}: {
  number: number;
  title: string;
  meta: string;
  links: readonly SongLink[];
  files?: readonly AttachmentView[];
  songKey: string | null;
}) {
  return (
    <li className="flex items-start gap-3 border-t border-line py-4 break-inside-avoid print:py-1.5">
      <span className="tabular w-6 shrink-0 font-bold text-soft">{number}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="font-bold">{title}</p>
        {meta && <p className="text-sm text-soft">{meta}</p>}
        <AttachmentChips items={files} className="mt-1.5" />
        <SongLinkChips links={links} className="mt-1.5" />
      </div>
      {songKey && <SongKey songKey={songKey} />}
    </li>
  );
}

/** A song's key in a small bordered box ("Tom G" for screen readers). */
export function SongKey({ songKey }: { songKey: string }) {
  return (
    <span className="min-w-9 shrink-0 text-right text-section font-extrabold text-primary">
      <span className="sr-only">{t.songs.key} </span>
      {songKey}
    </span>
  );
}
