import { Suspense } from "react";
import type { Metadata } from "next";
import { AdminGate } from "@/components/AdminGate";
import { BackLink } from "@/components/BackLink";
import { Loading } from "@/components/Loading";
import { SettingsList } from "@/components/SettingsList";
import { loadTemplateRows } from "@/lib/queries/settings";
import { t } from "@/i18n/pt-BR";

const copy = t.settingsLists.pages.modelos;

export const metadata: Metadata = { title: `${copy.title} · ${t.app.name}` };

// Configurações · Modelos de programação (Step 7.6, admin): the templates
// a category can point to; each opens its program in the Slice 3 template
// editor (the Saturday one in the Modelo da Celebração).
export default function TemplatesPage() {
  return (
    <>
      <BackLink fallbackHref="/gestao/configuracoes" />
      <h1 className="font-display text-[32px] leading-[38px] font-medium">{copy.title}</h1>
      <Suspense fallback={<Loading />}>
        <AdminGate>
          <Templates />
        </AdminGate>
      </Suspense>
    </>
  );
}

async function Templates() {
  const rows = await loadTemplateRows();
  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <p className="-mt-2 text-[15px] leading-[22px] text-stone">{copy.intro}</p>
      <SettingsList kind="modelos" rows={rows} addLabel={copy.add} />
    </div>
  );
}
