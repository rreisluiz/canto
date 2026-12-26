import Link from "next/link";
import { t } from "@/i18n/pt-BR";

// A page inside the app that isn't there, or that this person can't see (the
// two look the same, so nobody learns that a private event exists). The menu
// stays around it; the root not-found is a whole page of its own.
export default function AppNotFound() {
  return (
    <section className="flex flex-col items-start gap-3">
      <h1 className="text-title font-extrabold tracking-tight">{t.notFound.title}</h1>
      <p className="text-soft">{t.notFound.body}</p>
      <Link
        href="/"
        className="inline-flex min-h-12 items-center rounded-md bg-primary px-6 font-bold text-on-primary focus-visible:outline-3 focus-visible:outline-gold"
      >
        {t.common.goHome}
      </Link>
    </section>
  );
}
