import { Suspense } from "react";
import type { Metadata } from "next";
import { AdminGate } from "@/components/AdminGate";
import { BackLink } from "@/components/BackLink";
import { Loading } from "@/components/Loading";
import { SettingsList } from "@/components/SettingsList";
import { loadCategoryRows } from "@/lib/queries/settings";
import { t } from "@/i18n/pt-BR";

const copy = t.settingsLists.pages.categorias;

export const metadata: Metadata = { title: `${copy.title} · ${t.app.name}` };

// Configurações · Categorias de evento (Step 7.6, admin): name, who sees a
// new event and its template. Changing them never changes existing events;
// an archived category leaves the event form and stays on old events.
export default function CategoriesPage() {
  return (
    <>
      <BackLink fallbackHref="/gestao/configuracoes" />
      <h1 className="font-display text-[32px] leading-[38px] font-medium">{copy.title}</h1>
      <Suspense fallback={<Loading />}>
        <AdminGate>
          <Categories />
        </AdminGate>
      </Suspense>
    </>
  );
}

async function Categories() {
  const { rows, templates } = await loadCategoryRows();
  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <p className="-mt-2 text-[15px] leading-[22px] text-stone">{copy.intro}</p>
      <SettingsList
        kind="categorias"
        rows={rows}
        fields={["visibility", "template"]}
        templates={templates}
        addLabel={copy.add}
      />
    </div>
  );
}
