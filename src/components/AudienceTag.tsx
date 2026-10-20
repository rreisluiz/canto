import { Globe, Lock, Users, type LucideIcon } from "lucide-react";
import type { Audience } from "@/lib/domain/types";
import { t } from "@/i18n/pt-BR";

const icons: Record<Audience, LucideIcon> = { public: Globe, members: Users, targeted: Lock };

/**
 * Who an aviso is for, as icon + word in a neutral chip (like
 * VisibilityTag): globe Público, users Membros, lock and the targets'
 * names for Direcionado ("Louvor, Equipe de Celebração · 31 out"), read as
 * "Direcionado: …".
 */
export function AudienceTag({
  audience,
  targets = [],
}: {
  audience: Audience;
  targets?: readonly string[];
}) {
  const Icon = icons[audience];
  const named = audience === "targeted" && targets.length > 0;
  return (
    <span className="inline-flex max-w-full items-center gap-1 rounded-[6px] bg-paper-sunk px-2 py-0.5 text-xs leading-4 font-medium text-stone">
      <Icon aria-hidden className="size-3.5 shrink-0" />
      {named && <span className="sr-only">{t.announcements.audiences.targeted}: </span>}
      <span className="truncate">{named ? targets.join(", ") : t.announcements.audiences[audience]}</span>
    </span>
  );
}
