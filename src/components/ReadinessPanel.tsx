import { CircleCheck, Clock } from "lucide-react";
import { readinessLabel, type ReadinessIssue } from "@/lib/domain/readiness";
import { t } from "@/i18n/pt-BR";

/**
 * "Falta para sábado": what the event still lacks (`programReadiness`), in
 * amber, or "Tudo pronto para sábado" in olive. `weekday` is the event's
 * ("sábado", "quarta-feira").
 */
export function ReadinessPanel({ issues, weekday }: { issues: ReadinessIssue[]; weekday: string }) {
  if (issues.length === 0) {
    return (
      <section className="flex items-center gap-2 rounded-[12px] border border-olive-tint bg-olive-tint p-4 text-sm leading-5 font-semibold text-olive">
        <CircleCheck aria-hidden className="size-4 shrink-0" />
        {t.programEditor.allReady(weekday)}
      </section>
    );
  }
  return (
    <section
      aria-labelledby="falta"
      className="flex flex-col gap-2 rounded-[12px] border border-amber-tint bg-amber-tint p-4 text-amber"
    >
      <h2 id="falta" className="flex items-center gap-2 text-sm leading-5 font-semibold">
        <Clock aria-hidden className="size-4 shrink-0" />
        {t.programEditor.readinessTitle(weekday)}
      </h2>
      <ul className="stagger flex list-disc flex-col gap-1 pl-6 text-sm leading-5">
        {issues.map((issue, i) => (
          <li key={i}>{readinessLabel(issue)}</li>
        ))}
      </ul>
    </section>
  );
}
