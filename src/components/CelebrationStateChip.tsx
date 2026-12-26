import { CircleCheck, CircleX, FilePen, Music, UserRoundX, type LucideIcon } from "lucide-react";
import type { CelebrationState } from "@/lib/domain/celebrations";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

export const celebrationStates: Record<CelebrationState, { icon: LucideIcon; className: string }> = {
  published: { icon: CircleCheck, className: "bg-ok-tint text-ok" },
  // A draft is a state, not a problem: neutral (like the Programação list).
  draft: { icon: FilePen, className: "bg-sunken text-ink" },
  missing_people: { icon: UserRoundX, className: "bg-warn-tint text-warn" },
  missing_songs: { icon: Music, className: "bg-warn-tint text-warn" },
  cancelled: { icon: CircleX, className: "bg-danger-tint text-danger" },
};

/** A celebration's state for leaders: Publicada, Rascunho, Falta gente, Falta música, Cancelada (icon + word). */
export function CelebrationStateChip({ state }: { state: CelebrationState }) {
  const { icon: Icon, className } = celebrationStates[state];
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-xs font-bold",
        className,
      )}
    >
      <Icon aria-hidden className="size-4" />
      {t.celebrations.states[state]}
    </span>
  );
}
