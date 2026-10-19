import { CircleCheck, CircleX, FilePen, Music, UserRoundX, type LucideIcon } from "lucide-react";
import type { CelebrationState } from "@/lib/domain/celebrations";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

export const celebrationStates: Record<CelebrationState, { icon: LucideIcon; className: string }> = {
  published: { icon: CircleCheck, className: "bg-olive-tint text-olive" },
  // A draft is a state, not a problem: neutral (like the Programação list).
  draft: { icon: FilePen, className: "bg-paper-sunk text-ink" },
  missing_people: { icon: UserRoundX, className: "bg-amber-tint text-amber" },
  missing_songs: { icon: Music, className: "bg-amber-tint text-amber" },
  cancelled: { icon: CircleX, className: "bg-wine-tint text-wine" },
};

/** A celebration's state for leaders: Publicada, Rascunho, Falta gente, Falta música, Cancelada (icon + word). */
export function CelebrationStateChip({ state }: { state: CelebrationState }) {
  const { icon: Icon, className } = celebrationStates[state];
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-[6px] px-2 py-0.5 text-xs leading-4 font-medium",
        className,
      )}
    >
      <Icon aria-hidden className="size-3.5" />
      {t.celebrations.states[state]}
    </span>
  );
}
