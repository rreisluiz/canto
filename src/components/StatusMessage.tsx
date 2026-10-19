import { CircleCheck } from "lucide-react";
import type { StatusKey } from "@/lib/domain/navigation";
import { t } from "@/i18n/pt-BR";

/**
 * "Evento excluído", "Evento reativado"…: the line a page shows after an
 * action sent it back here (`?ok=excluido`, `withStatus`). Nothing for any
 * other value.
 */
export function StatusMessage({
  params,
}: {
  params: Record<string, string | string[] | undefined>;
}) {
  const key = params.ok;
  if (typeof key !== "string" || !Object.hasOwn(t.statusMessages, key)) return null;
  return (
    <p
      role="status"
      className="no-print flex items-center gap-2 rounded-[12px] bg-olive-tint px-4 py-3 text-[15px] leading-[22px] text-olive"
    >
      <CircleCheck aria-hidden className="size-4 shrink-0" />
      {t.statusMessages[key as StatusKey]}
    </p>
  );
}
