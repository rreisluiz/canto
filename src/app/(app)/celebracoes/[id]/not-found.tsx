import Link from "next/link";
import { t } from "@/i18n/pt-BR";

// Same message for a bad id, an event RLS hides and a non-celebration, so the
// page never tells that a private event exists.
export default function CelebrationNotFound() {
  return (
    <section className="flex flex-col gap-2 rounded-lg border border-line bg-surface p-4">
      <h1 className="font-extrabold text-section">
        {t.celebrations.notFoundTitle}
      </h1>
      <p className="text-base text-soft">{t.celebrations.notFound}</p>
      <Link
        href="/calendario"
        className="inline-flex min-h-11 items-center self-start font-bold text-primary underline underline-offset-4 focus-visible:outline-3 focus-visible:outline-gold"
      >
        {t.celebrations.seeCalendar}
      </Link>
    </section>
  );
}
