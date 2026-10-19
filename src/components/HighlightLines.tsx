import { PeopleNames } from "@/components/PersonName";
import type { EventHighlights } from "@/lib/domain/highlights";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

const h = t.highlights;

/**
 * "Mensagem com Alexandre — A graça que sustenta" and "Louvor com Ministério
 * EON · Acústico" (the words of `highlightLines`), the preachers through
 * `PeopleNames` so my own name stands out. Nothing when neither is set.
 */
export function HighlightLines({
  highlights,
  meId = "",
  className,
}: {
  highlights: EventHighlights;
  meId?: string;
  className?: string;
}) {
  const { message, worship } = highlights;
  if (!message && !worship) return null;
  return (
    <div className={cn("flex flex-col text-sm leading-5", className)}>
      {message && (
        <p>
          <span className="font-medium">{h.message}</span>
          {message.preachers.length > 0 && (
            <>
              {` ${h.with} `}
              <PeopleNames people={message.preachers} meId={meId} />
            </>
          )}
          {message.theme && (
            <span className="text-stone">{` ${h.themeSeparator} ${message.theme}`}</span>
          )}
        </p>
      )}
      {worship && (
        <p>
          <span className="font-medium">{h.worship}</span>
          {worship.group && ` ${h.with} ${worship.group}`}
          {worship.format && (
            <span className="text-stone">{` ${h.formatSeparator} ${worship.format}`}</span>
          )}
        </p>
      )}
    </div>
  );
}
