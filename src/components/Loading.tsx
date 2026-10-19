import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

/**
 * While a page part loads: a few quiet blocks that breathe, shaped like the
 * cards to come, and "Carregando…" for screen readers.
 */
export function Loading({ blocks = 3, className }: { blocks?: number; className?: string }) {
  return (
    <div role="status" className={cn("flex flex-col gap-3", className)}>
      <span className="sr-only">{t.common.loading}</span>
      {Array.from({ length: blocks }, (_, i) => (
        <div
          key={i}
          aria-hidden
          className="h-20 animate-pulse rounded-[12px] bg-paper-sunk"
          style={{ animationDelay: `${i * 150}ms` }}
        />
      ))}
    </div>
  );
}
