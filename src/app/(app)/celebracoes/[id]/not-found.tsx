import Link from "next/link";
import { t } from "@/i18n/pt-BR";

// Same message for a bad id, an event RLS hides and a non-celebration, so the
// page never tells that a private event exists.
export default function CelebrationNotFound() {
  return (
    <section className="flex flex-col gap-2 rounded-[12px] border border-hairline bg-paper p-4">
      <h1 className="font-display text-[22px] leading-7 font-medium">
        {t.celebrations.notFoundTitle}
      </h1>
      <p className="text-[15px] leading-[22px] text-stone">{t.celebrations.notFound}</p>
      <Link
        href="/calendario"
        className="inline-flex min-h-11 items-center self-start font-medium text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-brass"
      >
        {t.celebrations.seeCalendar}
      </Link>
    </section>
  );
}
