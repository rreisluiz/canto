import Link from "next/link";
import { LogIn } from "lucide-react";
import { t } from "@/i18n/pt-BR";

/**
 * The public agenda's top bar: "Canto" (to the agenda) and "Entrar". It
 * never reads the session, so the agenda can be cached for everyone.
 */
export function PublicHeader() {
  return (
    <header className="no-print sticky top-0 z-10 bg-night text-on-night">
      <div className="mx-auto flex h-14 max-w-[1200px] items-center gap-1 px-4 sm:px-6 lg:px-8">
        <Link
          href="/agenda"
          className="-mx-2 inline-flex min-h-11 items-center rounded-md px-2 font-extrabold text-section focus-visible:outline-2 focus-visible:outline-gold"
        >
          {t.app.name}
        </Link>
        <Link
          href="/entrar"
          className="ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-md px-3 text-sm font-medium hover:bg-on-night/10 focus-visible:outline-2 focus-visible:outline-gold"
        >
          <LogIn aria-hidden className="size-4" />
          {t.agenda.signIn}
        </Link>
      </div>
    </header>
  );
}
