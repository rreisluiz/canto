import Link from "next/link";
import { Lock } from "lucide-react";
import { t } from "@/i18n/pt-BR";

/** A page I may not open: lock + `title` ("Área restrita às lideranças") + a way back to Início. */
export function RestrictedNotice({ title }: { title: string }) {
  return (
    <section className="flex max-w-2xl flex-col gap-2 rounded-[12px] border border-hairline bg-paper p-4">
      <p className="flex items-center gap-2 text-[15px] leading-[22px] font-medium">
        <Lock aria-hidden className="size-4 shrink-0 text-stone" />
        {title}
      </p>
      <p className="text-[15px] leading-[22px] text-stone">{t.gestao.restrictedHint}</p>
      <Link
        href="/"
        className="inline-flex min-h-11 items-center self-start font-medium text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-brass"
      >
        {t.common.goHome}
      </Link>
    </section>
  );
}
