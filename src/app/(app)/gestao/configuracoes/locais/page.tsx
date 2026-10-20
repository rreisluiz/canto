import { Suspense } from "react";
import type { Metadata } from "next";
import { AdminGate } from "@/components/AdminGate";
import { BackLink } from "@/components/BackLink";
import { Loading } from "@/components/Loading";
import { SettingsList } from "@/components/SettingsList";
import { loadLocationRows } from "@/lib/queries/settings";
import { t } from "@/i18n/pt-BR";

const copy = t.settingsLists.pages.locais;

export const metadata: Metadata = { title: `${copy.title} · ${t.app.name}` };

// Configurações · Locais (Step 7.6, admin): name, order and "Aparece na
// agenda pública"; archived places leave the event form and stay on old events.
export default function LocationsPage() {
  return (
    <>
      <BackLink fallbackHref="/gestao/configuracoes" />
      <h1 className="font-display text-[32px] leading-[38px] font-medium">{copy.title}</h1>
      <Suspense fallback={<Loading />}>
        <AdminGate>
          <Locations />
        </AdminGate>
      </Suspense>
    </>
  );
}

async function Locations() {
  const rows = await loadLocationRows();
  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <p className="-mt-2 text-[15px] leading-[22px] text-stone">{copy.intro}</p>
      <SettingsList kind="locais" rows={rows} fields={["public"]} addLabel={copy.add} />
    </div>
  );
}
