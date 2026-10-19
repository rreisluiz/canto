import { FilePen, Music, UserRoundX, type LucideIcon } from "lucide-react";
import type { ReadinessBadge } from "@/lib/domain/readiness";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

const badges: Record<ReadinessBadge, { icon: LucideIcon; className: string }> = {
  // A draft is a state, not a problem: neutral.
  draft: { icon: FilePen, className: "bg-paper-sunk text-ink" },
  missing_song: { icon: Music, className: "bg-amber-tint text-amber" },
  open_position: { icon: UserRoundX, className: "bg-amber-tint text-amber" },
};

/** One badge of the Programação list: Rascunho, Falta música or Vaga aberta (icon + word). */
export function ReadinessBadgeChip({ badge }: { badge: ReadinessBadge }) {
  const { icon: Icon, className } = badges[badge];
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-[6px] px-2 py-0.5 text-xs leading-4 font-medium",
        className,
      )}
    >
      <Icon aria-hidden className="size-3.5" />
      {t.programEditor.badges[badge]}
    </span>
  );
}
