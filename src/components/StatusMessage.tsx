import { CircleCheck } from "lucide-react";
import { t } from "@/i18n/pt-BR";

const messages = t.statusMessages;

/** The `?ok=` values a page can be sent back with after an action. */
export type StatusKey = keyof typeof messages;

/** The address to go back to after an action, with its `?ok=` message. */
export function withStatus(href: string, key: StatusKey): string {
  const url = new URL(href, "http://canto.local");
  url.searchParams.set("ok", key);
  return `${url.pathname}${url.search}`;
}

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
  if (typeof key !== "string" || !(key in messages)) return null;
  return (
    <p
      role="status"
      className="no-print flex items-center gap-2 rounded-[12px] bg-olive-tint px-4 py-3 text-[15px] leading-[22px] text-olive"
    >
      <CircleCheck aria-hidden className="size-4 shrink-0" />
      {messages[key as StatusKey]}
    </p>
  );
}
