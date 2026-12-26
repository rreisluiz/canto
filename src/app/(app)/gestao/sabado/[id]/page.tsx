import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Loading } from "@/components/Loading";
import { ManageGate } from "@/components/ManageGate";
import { loadDay } from "@/components/saturday/loadDay";
import { SaturdayView } from "@/components/saturday/SaturdayView";
import { StatusMessage } from "@/components/StatusMessage";
import { getAccess } from "@/lib/auth";
import { eventTitle } from "@/lib/queries/event-title";
import { t } from "@/i18n/pt-BR";

export async function generateMetadata({
  params,
}: Pick<PageProps<"/gestao/sabado/[id]">, "params">): Promise<Metadata> {
  return eventTitle((await params).id, "day", t.nav.saturday);
}

type Props = PageProps<"/gestao/sabado/[id]">;

// "O sábado inteiro numa página": program, teams and notes of one day.
export default function SaturdayPage({ params, searchParams }: Props) {
  return (
    <div>
      <Suspense fallback={<Loading />}>
        <ManageGate area={["celebrations", "schedules", "sermon", "repertoire"]}>
          <Saturday params={params} searchParams={searchParams} />
        </ManageGate>
      </Suspense>
    </div>
  );
}

async function Saturday({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const [{ id }, query, access] = await Promise.all([params, searchParams, getAccess()]);
  const day = await loadDay(id, access);
  if (!day) notFound();
  return (
    <>
      <StatusMessage params={query} />
      <SaturdayView day={day} access={access} />
    </>
  );
}
