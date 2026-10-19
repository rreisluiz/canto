import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Lock } from "lucide-react";
import { z } from "zod";
import { Repertoire } from "@/components/Repertoire";
import { RestrictedNotice } from "@/components/RestrictedNotice";
import { getAccess } from "@/lib/auth";
import { searchRepertoire } from "@/lib/queries/repertoire";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.nav.worship} · ${t.app.name}` };

// The Louvor area. Slice 2 has only the Repertório tab; Escalas, Músicas
// por sábado and Equipe come with the Louvor slice. The title shows at once;
// access, the search (`?q=`) and the query stream in behind this page's own
// Suspense. Louvor leaders and admin edit; other leaders read.
export default function WorshipAreaPage({ searchParams }: PageProps<"/gestao/louvor">) {
  return (
    <>
      <h1 className="font-display text-[32px] leading-[38px] font-medium">{t.nav.worship}</h1>
      <nav aria-label={t.repertoire.tabsLabel} className="-mt-2 flex gap-1 border-b border-hairline">
        <Link
          href="/gestao/louvor"
          aria-current="page"
          className="flex min-h-11 items-center px-4 text-sm font-semibold text-ink shadow-[inset_0_-2px_0_var(--ink)] focus-visible:outline-2 focus-visible:outline-brass"
        >
          {t.repertoire.title}
        </Link>
      </nav>
      <Suspense fallback={<p className="text-sm text-stone">{t.common.loading}</p>}>
        <WorshipArea searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function WorshipArea({ searchParams }: Pick<PageProps<"/gestao/louvor">, "searchParams">) {
  const [access, params] = await Promise.all([getAccess(), searchParams]);
  if (!access.canManage) return <RestrictedNotice title={t.gestao.restrictedLeaders} />;

  const q = typeof params.q === "string" ? params.q.trim().slice(0, 120) : "";
  const editId =
    typeof params.editar === "string" && z.uuid().safeParse(params.editar).success
      ? params.editar
      : null;
  const songs = await searchRepertoire(q, new Date());

  return (
    <>
      {access.editsWorship ? (
        <p className="-mt-2 text-sm leading-5 text-stone">{t.repertoire.editorIntro}</p>
      ) : (
        <p className="-mt-2 flex items-center gap-2 text-sm leading-5 text-stone">
          <Lock aria-hidden className="size-4 shrink-0" />
          {t.repertoire.readOnly}
        </p>
      )}
      <div className="max-w-[800px]">
        {/* A new search or ?editar= starts the list again (which form is open). */}
        <Repertoire
          key={`${q}|${editId ?? ""}`}
          songs={songs}
          q={q}
          editable={access.editsWorship}
          editId={editId}
        />
      </div>
    </>
  );
}
