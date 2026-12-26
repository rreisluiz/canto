import { Ban, Check, Clock, Lock } from "lucide-react";
import { Mark } from "@/components/kit";
import type { PersonAccess } from "@/lib/domain/people";
import type { AppRole } from "@/lib/domain/types";
import { t } from "@/i18n/pt-BR";

const { access: words } = t.people;

/** Whether somebody uses the app, in an icon and words. */
export function PersonAccessChip({ access, active }: { access: PersonAccess; active: boolean }) {
  if (!active) {
    return (
      <Mark tone="danger" icon={Ban}>
        {words.inactive}
      </Mark>
    );
  }
  const look = {
    active: { tone: "ok", icon: Check },
    invited: { tone: "warn", icon: Clock },
    none: { tone: "soft", icon: Lock },
  } as const;
  return (
    <Mark tone={look[access].tone} icon={look[access].icon}>
      {words[access]}
    </Mark>
  );
}

/** A role beside a name: "Direção", "Secretaria"; nothing for a member. */
export function RoleChip({ role }: { role: AppRole }) {
  if (role === "member") return null;
  return (
    <span className="inline-flex shrink-0 items-center rounded-full bg-gold-tint px-2.5 py-0.5 text-xs font-bold text-gold-text">
      {t.people.roles[role]}
    </span>
  );
}
