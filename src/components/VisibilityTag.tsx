import { Globe, Lock, Users, type LucideIcon } from "lucide-react";
import type { VisibilityLevel } from "@/lib/domain/types";
import { t } from "@/i18n/pt-BR";

const icons: Record<VisibilityLevel, LucideIcon> = {
  public: Globe,
  members: Users,
  team: Lock,
  ministry: Lock,
};

/**
 * Who sees something, as icon + word in a neutral chip. On program items:
 * Público, Membros or Equipe. On events (`on="event"`): Público, Membros,
 * Liderança, or the ministry's short name for a Ministério event ("Louvor").
 */
export function VisibilityTag({
  level,
  on = "item",
  ministryName,
}: {
  level: VisibilityLevel;
  on?: "item" | "event";
  ministryName?: string | null;
}) {
  const Icon = icons[level];
  const label =
    level === "ministry"
      ? (ministryName ?? t.eventVisibility.ministry)
      : on === "event"
        ? t.eventVisibility[level]
        : t.visibility[level];
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-[6px] bg-paper-sunk px-2 py-0.5 text-xs leading-4 font-medium text-stone">
      <Icon aria-hidden className="size-3.5" />
      {label}
    </span>
  );
}
