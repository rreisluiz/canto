import { Ban, UserRound } from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import type { PersonAccess } from "@/lib/domain/people";
import type { AppRole } from "@/lib/domain/types";
import { t } from "@/i18n/pt-BR";

const { access: words } = t.people;

/**
 * A person's access as icon + word: Ativo (olive ✓), Convidado (amber
 * clock), Sem acesso (neutral), Desativada (wine).
 */
export function PersonAccessChip({ access, active }: { access: PersonAccess; active: boolean }) {
  if (!active) {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-sm bg-danger-tint px-2 py-0.5 text-xs font-medium text-danger">
        <Ban aria-hidden className="size-3.5" />
        {words.inactive}
      </span>
    );
  }
  if (access === "active") return <StatusBadge variant="ok">{words.active}</StatusBadge>;
  if (access === "invited") return <StatusBadge variant="pending">{words.invited}</StatusBadge>;
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-sm bg-sunken px-2 py-0.5 text-xs font-medium text-ink">
      <UserRound aria-hidden className="size-3.5" />
      {words.none}
    </span>
  );
}

/** A role chip next to a name: "Administrador" or "Secretaria"; nothing for a member. */
export function RoleChip({ role }: { role: AppRole }) {
  if (role === "member") return null;
  return (
    <span className="inline-flex shrink-0 items-center rounded-sm border border-line px-1.5 py-0.5 text-xs font-medium text-soft">
      {t.people.roles[role]}
    </span>
  );
}
