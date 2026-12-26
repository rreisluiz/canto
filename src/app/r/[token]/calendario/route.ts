import { icsFile } from "@/lib/domain/answer-link";
import { loadAnswerLink } from "@/lib/queries/answer-link";
import { t } from "@/i18n/pt-BR";

/** "Guardar no meu calendário": the day as an .ics file the phone's calendar opens. */
export async function GET(_request: Request, { params }: RouteContext<"/r/[token]/calendario">) {
  const link = await loadAnswerLink((await params).token);
  if (!link || link.state === "expired" || link.state === "gone" || link.state === "cancelled")
    return new Response(null, { status: 404 });
  const jobs = [...new Set(link.jobs.map((job) => job.position))].join(", ");
  const file = icsFile({
    id: `${link.eventId}-${link.ministry}`,
    title: `${link.title}: ${jobs}`,
    description: t.answerLink.jobIn(jobs, link.ministry),
    location: link.location,
    startsAt: link.jobs[0]?.startsAt ?? link.startsAt,
    endsAt: link.endsAt,
    now: new Date(),
  });
  return new Response(file, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="canto.ics"',
      "Cache-Control": "private, no-store",
    },
  });
}
