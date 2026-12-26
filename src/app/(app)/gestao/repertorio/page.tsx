import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { EditedBy, PageHead, textLink } from "@/components/kit";
import { Loading } from "@/components/Loading";
import { ManageGate } from "@/components/ManageGate";
import { Repertoire } from "@/components/Repertoire";
import { getAccess } from "@/lib/auth";
import { searchRepertoire } from "@/lib/queries/repertoire";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.nav.songs} · ${t.app.name}` };

// Gestão · Repertório: the songs library. Every leader consults it (the
// preacher picks a key, Mídia finds the lyrics); Louvor's leaders, and who
// was given the area, change it. ?musica= opens one song (the picker's
// "Editar no repertório"); ?arquivadas=1 lists the archived ones.
export default function RepertoirePage({ searchParams }: PageProps<"/gestao/repertorio">) {
  return (
    <>
      <PageHead title={t.nav.songs}>
        <Suspense>
          <WhoEdits />
        </Suspense>
      </PageHead>
      <Suspense fallback={<Loading />}>
        <ManageGate area="repertoire">
          <Library searchParams={searchParams} />
        </ManageGate>
      </Suspense>
    </>
  );
}

async function WhoEdits() {
  const access = await getAccess();
  return <EditedBy mine={access.editsWorship} name="Louvor" />;
}

async function Library({ searchParams }: Pick<PageProps<"/gestao/repertorio">, "searchParams">) {
  const [access, params] = await Promise.all([getAccess(), searchParams]);
  const archived = params.arquivadas === "1";
  const songs = await searchRepertoire("", new Date(), archived);
  const asked = typeof params.musica === "string" ? params.musica : null;
  return (
    <>
      <Repertoire
        key={`${archived}|${asked}`}
        songs={songs}
        archived={archived}
        editable={access.editsWorship}
        openId={songs.some((s) => s.id === asked) ? asked : null}
      />
      <Link
        href={archived ? "/gestao/repertorio" : "/gestao/repertorio?arquivadas=1"}
        className={`${textLink} mt-5`}
      >
        {archived ? t.repertoire.showActive : t.repertoire.showArchived}
      </Link>
    </>
  );
}
