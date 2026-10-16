"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { t } from "@/i18n/pt-BR";

/**
 * "‹ Voltar": goes back to the page I came from (calendar, Minhas escalas…).
 * When there is nothing to go back to (a link opened in a new tab, the
 * installed app on iPhone has no back button), it goes to `fallbackHref`;
 * that is also where it goes before JavaScript loads.
 */
export function BackLink({ fallbackHref }: { fallbackHref: string }) {
  const router = useRouter();
  return (
    <Link
      href={fallbackHref}
      onClick={(e) => {
        if (window.history.length > 1) {
          e.preventDefault();
          router.back();
        }
      }}
      className="no-print -my-3 inline-flex min-h-11 items-center gap-1 self-start text-sm text-stone hover:text-ink focus-visible:outline-2 focus-visible:outline-brass"
    >
      <ChevronLeft aria-hidden className="size-4" />
      {t.common.back}
    </Link>
  );
}
