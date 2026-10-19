import type { SongLink } from "@/lib/domain/types";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

/**
 * A song's links as chips that open in a new tab (cifra, YouTube…). Not
 * printed: a URL is useless on paper.
 */
export function SongLinkChips({
  links,
  className,
}: {
  links: readonly SongLink[];
  className?: string;
}) {
  if (links.length === 0) return null;
  return (
    <ul className={cn("no-print flex flex-wrap gap-x-2 gap-y-3", className)}>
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
  );
}
