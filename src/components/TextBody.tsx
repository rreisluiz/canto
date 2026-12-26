import { renderText } from "@/lib/domain/texts";
import { cn } from "@/lib/utils";

/** A Canto Diário text's body: paragraphs and highlighted sentences. */
export function TextBody({ body, className }: { body: string; className?: string }) {
  return (
    <div
      className={cn("text-body", className)}
      // Safe: renderText escapes everything typed, then adds its own tags.
      dangerouslySetInnerHTML={{ __html: renderText(body) }}
    />
  );
}
