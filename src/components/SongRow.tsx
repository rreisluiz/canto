import type { SongLink } from "@/lib/domain/types";
import { t } from "@/i18n/pt-BR";

/**
 * One song of "Músicas do dia": number, title, meta line (stone), the song's
 * links as chips and the key in a bordered box on the right. Links are not
 * printed (a URL is useless on paper).
 */
export function SongRow({
  number,
  title,
  meta,
  links,
  songKey,
}: {
  number: number;
  title: string;
  meta: string;
  links: readonly SongLink[];
  songKey: string | null;
}) {
  return (
    <li className="flex items-start gap-3 border-t border-hairline px-4 py-3 break-inside-avoid first:border-t-0 print:py-1.5">
      <span className="tabular w-5 shrink-0 text-sm leading-5 text-stone">{number}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="text-sm leading-5 font-medium">{title}</p>
        {meta && <p className="text-[13px] leading-[18px] text-stone">{meta}</p>}
        {links.length > 0 && (
          <ul className="no-print mt-1.5 flex flex-wrap gap-x-2 gap-y-3">
            {links.map((link) => (
              <li key={link.url}>
                {/* The chip looks 32 px tall; ::after grows the touch area to 44 px. */}
                <a
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="relative inline-flex h-8 items-center rounded-[6px] bg-paper-sunk px-3 text-xs leading-4 font-medium text-ink after:absolute after:inset-x-0 after:-inset-y-1.5 hover:bg-hairline focus-visible:outline-2 focus-visible:outline-brass"
                >
                  {link.label}
                  <span className="sr-only"> {t.common.opensInNewTab}</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
      {songKey && (
        <span className="min-w-9 shrink-0 rounded-[6px] border border-hairline px-1.5 py-0.5 text-center text-[13px] leading-[18px] font-medium">
          <span className="sr-only">{t.songs.key} </span>
          {songKey}
        </span>
      )}
    </li>
  );
}
