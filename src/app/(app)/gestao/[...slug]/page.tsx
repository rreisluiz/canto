import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { RestrictedNotice } from "@/components/RestrictedNotice";
import { getAccess } from "@/lib/auth";
import { findSection } from "@/lib/gestao";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.gestao.title} · ${t.app.name}` };

// "Em breve" for every Gestão section not built yet, so no link is ever
// broken (also /gestao/programacao/<id> from "Editar programação"). A real
// page such as calendario/page.tsx is more specific than this catch-all, so
// it takes over its URLs as soon as it exists: nothing here to delete.
export default function ComingSoonPage({ params }: PageProps<"/gestao/[...slug]">) {
  return (
    <Suspense fallback={<p className="text-sm text-stone">{t.common.loading}</p>}>
      <ComingSoon params={params} />
    </Suspense>
  );
}

async function ComingSoon({ params }: Pick<PageProps<"/gestao/[...slug]">, "params">) {
  const { slug } = await params;
  const section = findSection(slug[0]);
  if (!section) notFound();

  const access = await getAccess();
  const restricted = !access.canManage
    ? t.gestao.restrictedLeaders
    : section.adminOnly && !access.isAdmin
      ? t.gestao.restrictedAdmin
      : null;

  // A fragment: its parts are items of the layout's flex column.
  return (
    <>
      {access.canManage && (
        // Phones only: on desktop the sidebar is there.
        <Link
          href="/gestao"
          className="-my-3 inline-flex min-h-11 items-center gap-1 self-start text-sm text-stone hover:text-ink focus-visible:outline-2 focus-visible:outline-brass lg:hidden"
        >
          <ChevronLeft aria-hidden className="size-4" />
          {t.gestao.title}
        </Link>
      )}
      <h1 className="font-display text-[32px] leading-[38px] font-medium">{section.label}</h1>
      {restricted ? (
        <RestrictedNotice title={restricted} />
      ) : (
        <section className="flex flex-col items-start gap-2 rounded-[12px] border border-hairline bg-paper p-4">
          <span className="inline-flex items-center rounded-[6px] bg-paper-sunk px-2 py-0.5 text-xs leading-4 font-medium text-ink">
            {t.gestao.comingSoon}
          </span>
          <p className="text-[15px] leading-[22px] text-stone">{t.gestao.comingSoonBody}</p>
        </section>
      )}
    </>
  );
}
