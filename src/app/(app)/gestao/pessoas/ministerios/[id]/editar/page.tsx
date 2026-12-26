import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { CrumbLink } from "@/components/CrumbLink";
import { PageHead } from "@/components/kit";
import { Loading } from "@/components/Loading";
import { MinistryForm } from "@/components/people/MinistryForm";
import { RestrictedNotice } from "@/components/RestrictedNotice";
import { getAccess } from "@/lib/auth";
import { canConfigure } from "@/lib/domain/access";
import { loadMinistryForm } from "@/lib/queries/ministry-form";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.teams.configure} · ${t.app.name}` };

type Props = PageProps<"/gestao/pessoas/ministerios/[id]/editar">;

export default function EditMinistryPage({ params }: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <EditMinistry params={params} />
    </Suspense>
  );
}

async function EditMinistry({ params }: Pick<Props, "params">) {
  const [{ id }, access] = await Promise.all([params, getAccess()]);
  if (!canConfigure(access, "ministries")) {
    return <RestrictedNotice title={t.ministryForm.errors.notAllowed} />;
  }
  const data = z.uuid().safeParse(id).success ? await loadMinistryForm(id, new Date()) : null;
  if (!data?.ministry) notFound();
  return (
    <>
      <PageHead
        above={
          <CrumbLink href={`/gestao/pessoas/ministerios/${id}`}>{data.ministry.name}</CrumbLink>
        }
        title={t.ministryForm.editTitle(data.ministry.name)}
      />
      <MinistryForm data={data} />
    </>
  );
}
