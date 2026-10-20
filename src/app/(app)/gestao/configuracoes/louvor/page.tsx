import { Suspense } from "react";
import type { Metadata } from "next";
import { AdminGate } from "@/components/AdminGate";
import { BackLink } from "@/components/BackLink";
import { Loading } from "@/components/Loading";
import { SettingsList } from "@/components/SettingsList";
import { loadWorshipRows } from "@/lib/queries/settings";
import { t } from "@/i18n/pt-BR";

const copy = t.settingsLists.pages.louvor;
const sectionTitle = "font-display text-lg leading-6 font-medium";

export const metadata: Metadata = { title: `${copy.title} · ${t.app.name}` };

// Configurações · Grupos e formatos do louvor (Step 7.6, admin): the
// choices of "Louvor com …". Groups and formats keep their Slice 2 `active`
// flag ("Arquivar" turns it off). Desktop: the two lists side by side.
export default function WorshipListsPage() {
  return (
    <>
      <BackLink fallbackHref="/gestao/configuracoes" />
      <h1 className="font-display text-[32px] leading-[38px] font-medium">{copy.title}</h1>
      <Suspense fallback={<Loading />}>
        <AdminGate>
          <WorshipLists />
        </AdminGate>
      </Suspense>
    </>
  );
}

async function WorshipLists() {
  const { groups, formats } = await loadWorshipRows();
  return (
    <>
      <p className="-mt-2 max-w-2xl text-[15px] leading-[22px] text-stone">{copy.intro}</p>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <section aria-labelledby="grupos" className="flex min-w-0 flex-col gap-3">
          <h2 id="grupos" className={sectionTitle}>
            {copy.groups}
          </h2>
          <SettingsList kind="grupos" rows={groups} addLabel={copy.addGroup} />
        </section>
        <section aria-labelledby="formatos" className="flex min-w-0 flex-col gap-3">
          <h2 id="formatos" className={sectionTitle}>
            {copy.formats}
          </h2>
          <SettingsList kind="formatos" rows={formats} addLabel={copy.addFormat} />
        </section>
      </div>
    </>
  );
}
