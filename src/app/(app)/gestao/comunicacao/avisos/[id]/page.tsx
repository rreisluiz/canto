import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { AnnouncementForm } from "@/components/AnnouncementForm";
import { BackLink } from "@/components/BackLink";
import { Notice, PageHead } from "@/components/kit";
import { Loading } from "@/components/Loading";
import { RestrictedNotice } from "@/components/RestrictedNotice";
import { getAccess } from "@/lib/auth";
import { loadAnnouncementForm } from "@/lib/queries/announcement-editor";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.avisosEditor.editTitle} · ${t.app.name}` };

// "Editar aviso" (Step 5.5): a manual aviso; an automatic one is only
// hidden or pinned, from the list.
export default function EditAnnouncementPage({ params }: PageProps<"/gestao/comunicacao/avisos/[id]">) {
  return (
    <>
      <BackLink fallbackHref="/gestao/comunicacao?ver=avisos" />
      <PageHead title={t.avisosEditor.editTitle} />
      <Suspense fallback={<Loading />}>
        <EditAnnouncement params={params} />
      </Suspense>
    </>
  );
}

async function EditAnnouncement({ params }: Pick<PageProps<"/gestao/comunicacao/avisos/[id]">, "params">) {
  const [access, { id }] = await Promise.all([getAccess(), params]);
  if (!access.editsCommunication) return <RestrictedNotice title={t.avisosEditor.form.errors.notAllowed} />;
  if (!z.uuid().safeParse(id).success) notFound();
  const now = new Date();
  const data = await loadAnnouncementForm(id, now);
  if (data.automatic) {
    return (
      <Notice>{t.avisosEditor.form.errors.automatic}</Notice>
    );
  }
  if (!data.initial) notFound();
  return <AnnouncementForm data={data} now={now} meId={access.personId} />;
}
