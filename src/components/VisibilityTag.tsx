import { Globe, Lock, Users, type LucideIcon } from "lucide-react";
import type { VisibilityLevel } from "@/lib/domain/types";
import { t } from "@/i18n/pt-BR";

const icons: Record<VisibilityLevel, LucideIcon> = {
  public: Globe,
  members: Users,
  team: Lock,
};

/** Who sees something, as icon + word in a neutral chip: Público, Membros or Equipe. */
export function VisibilityTag({ level }: { level: VisibilityLevel }) {
  const Icon = icons[level];
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-[6px] bg-paper-sunk px-2 py-0.5 text-xs leading-4 font-medium text-stone">
      <Icon aria-hidden className="size-3.5" />
      {t.visibility[level]}
    </span>
  );
}
