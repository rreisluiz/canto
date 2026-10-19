import { Suspense } from "react";
import type { Metadata } from "next";
import { AnnouncementForm } from "@/components/AnnouncementForm";
import { BackLink } from "@/components/BackLink";
import { Loading } from "@/components/Loading";
import { RestrictedNotice } from "@/components/RestrictedNotice";
import { getAccess } from "@/lib/auth";
import { loadAnnouncementForm } from "@/lib/queries/announcement-editor";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.avisosEditor.newTitle} · ${t.app.name}` };

// "Novo aviso" (Step 5.5): Mídia e Comunicação leaders and admin.
export default function NewAnnouncementPage() {
  return (
    <>
      <BackLink fallbackHref="/gestao/midia?aba=avisos" />
      <h1 className="font-display text-[32px] leading-[38px] font-medium">
        {t.avisosEditor.newTitle}
      </h1>
      <Suspense fallback={<Loading />}>
        <NewAnnouncement />
      </Suspense>
    </>
  );
}

async function NewAnnouncement() {
  const access = await getAccess();
  if (!access.editsMedia) return <RestrictedNotice title={t.avisosEditor.form.errors.notAllowed} />;
  const now = new Date();
  const data = await loadAnnouncementForm(null, now);
  return <AnnouncementForm data={data} now={now} meId={access.personId} />;
}
