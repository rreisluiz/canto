import { CircleCheck, CircleX, Clock, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { assignmentStatusLabel } from "@/lib/domain/assignments";
import type { AssignmentStatus } from "@/lib/domain/types";

type Variant = "ok" | "pending" | "no" | "sabado";

const variants: Record<Variant, { className: string; icon: LucideIcon | null }> = {
  ok: { className: "bg-olive-tint text-olive", icon: CircleCheck },
  pending: { className: "bg-amber-tint text-amber", icon: Clock },
  no: { className: "bg-wine-tint text-wine", icon: CircleX },
  sabado: { className: "bg-brass-tint text-brass-text", icon: null },
};

/** Small label with icon + word (status is never color alone). "sabado" marks celebrations. */
export function StatusBadge({ variant, children }: { variant: Variant; children: React.ReactNode }) {
  const { className, icon: Icon } = variants[variant];
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-[6px] px-2 py-0.5 text-xs leading-4 font-medium",
        className,
      )}
    >
      {Icon && <Icon aria-hidden className="size-3.5" />}
      {children}
    </span>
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
