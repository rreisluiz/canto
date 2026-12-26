import { Suspense } from "react";
import type { Metadata } from "next";
import { Empty, PageHead } from "@/components/kit";
import { Loading } from "@/components/Loading";
import { StatusMessage } from "@/components/StatusMessage";
import { requirePerson } from "@/lib/auth";
import { loadCelebrationList } from "@/lib/queries/celebrations";
import { t } from "@/i18n/pt-BR";
import { CelebrationById } from "./CelebrationById";
import { CelebrationRows } from "./CelebrationRows";

export const metadata: Metadata = { title: `${t.celebrations.listTitle} · ${t.app.name}` };

/** "Ver mais" adds this many; never more than two years of Saturdays. */
const PAGE = 6;
const MAX_UPCOMING = 104;

// Meu canto · Celebração: today's celebration, or the next one, open right
// here (who comes on Saturday wants the program, not a list), and below it
// the next ones and the past ones by year.
export default function CelebrationsPage({ searchParams }: PageProps<"/celebracoes">) {
  return (
    <Suspense fallback={<Loading />}>
      <Celebrations searchParams={searchParams} />
    </Suspense>
  );
}

const intParam = (value: string | string[] | undefined) =>
  typeof value === "string" && /^\d{1,4}$/.test(value) ? Number(value) : null;

async function Celebrations({ searchParams }: Pick<PageProps<"/celebracoes">, "searchParams">) {
  const [person, params] = await Promise.all([requirePerson(), searchParams]);
  const now = new Date();
  const thisYear = now.getFullYear();
  const upcomingCount = Math.min(Math.max(intParam(params.proximas) ?? PAGE, PAGE), MAX_UPCOMING);
  const asked = intParam(params.ano);
  const year = asked && asked >= 2000 && asked <= thisYear ? asked : thisYear;
  const data = await loadCelebrationList(person, now, { upcomingCount, year });

  return (
    <>
      {data.current ? (
        <CelebrationById id={data.current.id} query={params} />
      ) : (
        <>
          <StatusMessage params={params} />
          <PageHead title={t.celebrations.listTitle} />
          <Empty>{t.celebrations.empty}</Empty>
        </>
      )}
      <div className="no-print mt-14">
        <CelebrationRows
          data={data}
          base="/celebracoes"
          hrefOf={(id) => `/celebracoes/${id}`}
          upcomingCount={upcomingCount}
          page={PAGE}
          year={year}
          thisYear={thisYear}
          leader={false}
        />
      </div>
    </>
  );
}
