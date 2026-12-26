import { Suspense } from "react";
import type { Metadata } from "next";
import { AdminGate } from "@/components/AdminGate";
import { BackLink } from "@/components/BackLink";
import { Loading } from "@/components/Loading";
import { SettingsList } from "@/components/SettingsList";
import { loadItemTypeRows } from "@/lib/queries/settings";
import { t } from "@/i18n/pt-BR";

const copy = t.settingsLists.pages.tipos;

export const metadata: Metadata = { title: `${copy.title} · ${t.app.name}` };

// Configurações · Tipos de item (Step 7.6, admin): the labels of program
// items; archived ones leave the item form and stay on the items that have them.
export default function ItemTypesPage() {
  return (
    <>
      <BackLink fallbackHref="/gestao/configuracoes" />
      <h1 className="text-title font-extrabold tracking-tight">{copy.title}</h1>
      <Suspense fallback={<Loading />}>
        <AdminGate part="lists">
          <ItemTypes />
        </AdminGate>
      </Suspense>
    </>
  );
}

async function ItemTypes() {
  const rows = await loadItemTypeRows();
  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <p className="-mt-2 text-base text-soft">{copy.intro}</p>
      <SettingsList kind="tipos" rows={rows} addLabel={copy.add} />
    </div>
  );
}
