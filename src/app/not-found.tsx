import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { t } from "@/i18n/pt-BR";

// Any unknown address, in pt-BR (Next's own 404 is in English). It sits
// outside (app), so there is no navbar or bottom nav; Início sends
// signed-out people to /entrar.
export default function NotFound() {
  return (
    <>
      <AppHeader />
      <main className="mx-auto w-full max-w-[640px] flex-1 px-4 py-6">
        <section className="flex flex-col gap-2 rounded-[12px] border border-hairline bg-paper p-4">
          <h1 className="font-display text-[22px] leading-7 font-medium">{t.notFound.title}</h1>
          <p className="text-[15px] leading-[22px] text-stone">{t.notFound.body}</p>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center self-start font-medium text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-brass"
          >
            {t.common.goHome}
          </Link>
        </section>
      </main>
    </>
  );
}
