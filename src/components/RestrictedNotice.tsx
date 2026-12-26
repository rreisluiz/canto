import Link from "next/link";
import { Lock } from "lucide-react";
import { t } from "@/i18n/pt-BR";

/** A page I may not open: lock + `title` ("Área restrita às lideranças") + a way back to Início. */
export function RestrictedNotice({ title }: { title: string }) {
  return (
    <section className="flex max-w-2xl flex-col gap-2 rounded-lg border border-line bg-surface p-4">
      <p className="flex items-center gap-2 text-base font-medium">
        <Lock aria-hidden className="size-4 shrink-0 text-soft" />
        {title}
      </p>
      <p className="text-base text-soft">{t.gestao.restrictedHint}</p>
      <Link
        href="/"
        className="inline-flex min-h-11 items-center self-start font-bold text-primary underline underline-offset-4 focus-visible:outline-3 focus-visible:outline-gold"
      >
        {t.common.goHome}
      </Link>
    </section>
  );
}
