import { Suspense } from "react";
import type { Metadata } from "next";
import { CrumbLink } from "@/components/CrumbLink";
import { PageHead } from "@/components/kit";
import { Loading } from "@/components/Loading";
import { MinistryForm } from "@/components/people/MinistryForm";
import { RestrictedNotice } from "@/components/RestrictedNotice";
import { getAccess } from "@/lib/auth";
import { canConfigure } from "@/lib/domain/access";
import { loadMinistryForm } from "@/lib/queries/ministry-form";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.ministryForm.newTitle} · ${t.app.name}` };

type Props = PageProps<"/gestao/pessoas/ministerios/novo">;

// "Novo ministério" (and "Novo grupo", `?grupo=1`: no functions).
export default function NewMinistryPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <NewMinistry searchParams={searchParams} />
    </Suspense>
  );
}

async function NewMinistry({ searchParams }: Pick<Props, "searchParams">) {
  const [access, params] = await Promise.all([getAccess(), searchParams]);
  if (!canConfigure(access, "ministries")) {
    return <RestrictedNotice title={t.ministryForm.errors.notAllowed} />;
  }
  const data = await loadMinistryForm(null, new Date());
  if (!data) return null;
  const asGroup = params.grupo === "1";
  return (
    <>
      <PageHead
        above={<CrumbLink href="/gestao/pessoas/ministerios">{t.teams.all}</CrumbLink>}
        title={asGroup ? t.teams.newGroup : t.ministryForm.newTitle}
      />
      <MinistryForm data={data} asGroup={asGroup} />
    </>
  );
}
