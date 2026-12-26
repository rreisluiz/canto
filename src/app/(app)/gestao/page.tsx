import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Empty, LinkButton } from "@/components/kit";
import { Loading } from "@/components/Loading";
import { loadDay } from "@/components/saturday/loadDay";
import { SaturdayView } from "@/components/saturday/SaturdayView";
import { RestrictedNotice } from "@/components/RestrictedNotice";
import { StatusMessage } from "@/components/StatusMessage";
import { getAccess } from "@/lib/auth";
import { navMenus } from "@/lib/domain/navigation";
import { loadNextCelebrationId } from "@/lib/queries/celebrations";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.nav.saturday} · ${t.app.name}` };

type Props = PageProps<"/gestao">;

// Gestão opens on the next Saturday: what leaders come for, already there.
export default function ManagementHome({ searchParams }: Props) {
  return (
    <div>
      <Suspense fallback={<Loading />}>
        <NextSaturday searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function NextSaturday({ searchParams }: Pick<Props, "searchParams">) {
  const [query, access] = await Promise.all([searchParams, getAccess()]);
  if (!access.canManage) {
    // Someone given one area (or Secretaria) starts on that page.
    const first = navMenus(access).management[0];
    if (first) redirect(first.href);
    return <RestrictedNotice title={t.gestao.restrictedLeaders} />;
  }
  const id = await loadNextCelebrationId(new Date());
  const day = id ? await loadDay(id, access) : null;
  return (
    <>
      <StatusMessage params={query} />
      {day ? (
        <SaturdayView day={day} access={access} />
      ) : (
        <Empty action={<LinkButton href="/calendario">{t.nav.calendar}</LinkButton>}>
          {t.saturday.noneNext}
        </Empty>
      )}
    </>
  );
}
