import { CircleCheck, CircleX, Clock, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { assignmentStatusLabel } from "@/lib/domain/assignments";
import { isSaturday } from "@/lib/domain/time";
import type { AssignmentStatus } from "@/lib/domain/types";
import { t } from "@/i18n/pt-BR";

type Variant = "ok" | "pending" | "no" | "sabado";

const variants: Record<Variant, { className: string; color: string; icon: LucideIcon | null }> = {
  ok: { className: "bg-olive-tint", color: "text-olive", icon: CircleCheck },
  pending: { className: "bg-amber-tint", color: "text-amber", icon: Clock },
  no: { className: "bg-wine-tint", color: "text-wine", icon: CircleX },
  sabado: { className: "bg-brass-tint", color: "text-brass-text", icon: null },
};

/** Small label with icon + word (status is never color alone). "sabado" marks celebrations. */
export function StatusBadge({ variant, children }: { variant: Variant; children: React.ReactNode }) {
  const { className, color, icon: Icon } = variants[variant];
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-[6px] px-2 py-0.5 text-xs leading-4 font-medium",
        className,
        color,
      )}
    >
      {Icon && <Icon aria-hidden className="size-3.5" />}
      {children}
    </span>
  );
}

/**
 * The brass mark of a celebration: "Sábado" on a Saturday, "Celebração"
 * on another day (an extra celebration, e.g. a baptism on a holiday).
 */
export function CelebrationBadge({ startsAt }: { startsAt: Date }) {
  return (
    <StatusBadge variant="sabado">
      {isSaturday(startsAt) ? t.event.saturday : t.event.celebration}
    </StatusBadge>
  );
}

const statusVariant: Record<AssignmentStatus, Variant> = {
  confirmed: "ok",
  pending: "pending",
  declined: "no",
};

/** "Confirmado", "Pendente" or "Recusado" for an assignment. */
export function AssignmentStatusBadge({ status }: { status: AssignmentStatus }) {
  return <StatusBadge variant={statusVariant[status]}>{assignmentStatusLabel(status)}</StatusBadge>;
}

/**
 * Only the status icon, with its word for screen readers. For dense lists
 * that show a legend with the words (e.g. "Equipe escalada").
 */
export function AssignmentStatusIcon({ status }: { status: AssignmentStatus }) {
  const { color, icon: Icon } = variants[statusVariant[status]];
  return (
    <>
      {Icon && <Icon aria-hidden className={cn("size-4 shrink-0", color)} />}
      <span className="sr-only">{assignmentStatusLabel(status)}:</span>
    </>
  );
}
