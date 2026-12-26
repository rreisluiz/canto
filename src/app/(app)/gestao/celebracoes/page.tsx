import { Suspense } from "react";
import type { Metadata } from "next";
import { Plus } from "lucide-react";
import { LinkButton, PageHead } from "@/components/kit";
import { Loading } from "@/components/Loading";
import { ManageGate } from "@/components/ManageGate";
import { StatusMessage } from "@/components/StatusMessage";
import { getAccess, requirePerson } from "@/lib/auth";
import { loadCelebrationList } from "@/lib/queries/celebrations";
import { t } from "@/i18n/pt-BR";
import { CelebrationRows } from "../../celebracoes/CelebrationRows";

export const metadata: Metadata = { title: `${t.nav.celebrationsAll} · ${t.app.name}` };

const PAGE = 8;
const intParam = (value: string | string[] | undefined) =>
  typeof value === "string" && /^\d{1,4}$/.test(value) ? Number(value) : null;

// Gestão · Celebrações: every Saturday with what is missing in it. Each one
// opens its Saturday page.
export default function ManagedCelebrationsPage({ searchParams }: PageProps<"/gestao/celebracoes">) {
  return (
    <>
      <PageHead title={t.nav.celebrationsAll}>
        <Suspense>
          <NewExtra />
        </Suspense>
      </PageHead>
      <Suspense fallback={<Loading />}>
        <ManageGate area="celebrations">
          <List searchParams={searchParams} />
        </ManageGate>
      </Suspense>
    </>
  );
}

async function NewExtra() {
  const access = await getAccess();
  if (!access.isAdmin) return null;
  return (
    <LinkButton href="/celebracoes/nova">
      <Plus aria-hidden />
      {t.celebrations.newExtra}
    </LinkButton>
  );
}

async function List({ searchParams }: Pick<PageProps<"/gestao/celebracoes">, "searchParams">) {
  const [person, params] = await Promise.all([requirePerson(), searchParams]);
  const now = new Date();
  const thisYear = now.getFullYear();
  const upcomingCount = Math.min(Math.max(intParam(params.proximas) ?? PAGE, PAGE), 104);
  const asked = intParam(params.ano);
  const year = asked && asked >= 2000 && asked <= thisYear ? asked : thisYear;
  return (
    <>
      <StatusMessage params={params} />
      <CelebrationRows
        data={await loadCelebrationList(person, now, { upcomingCount, year })}
        base="/gestao/celebracoes"
        hrefOf={(id) => `/gestao/sabado/${id}`}
        upcomingCount={upcomingCount}
        page={PAGE}
        year={year}
        thisYear={thisYear}
        leader
      />
    </>
  );
}
