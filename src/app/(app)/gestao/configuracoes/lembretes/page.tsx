import { Suspense } from "react";
import type { Metadata } from "next";
import { AdminGate } from "@/components/AdminGate";
import { BackLink } from "@/components/BackLink";
import { Loading } from "@/components/Loading";
import { SettingsList } from "@/components/SettingsList";
import { loadReminderRows } from "@/lib/queries/settings";
import { t } from "@/i18n/pt-BR";

const copy = t.settingsLists.pages.lembretes;

export const metadata: Metadata = { title: `${copy.title} · ${t.app.name}` };

// Configurações · Lembretes gerais (Step 7.6, admin): a title and a short
// text (markdown lite) for everyone who serves, shown in Minhas escalas.
export default function RemindersPage() {
  return (
    <>
      <BackLink fallbackHref="/gestao/configuracoes" />
      <h1 className="text-title font-extrabold tracking-tight">{copy.title}</h1>
      <Suspense fallback={<Loading />}>
        <AdminGate part="reminders">
          <Reminders />
        </AdminGate>
      </Suspense>
    </>
  );
}

async function Reminders() {
  const rows = await loadReminderRows();
  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <p className="-mt-2 text-base text-soft">{copy.intro}</p>
      <SettingsList
        kind="lembretes"
        rows={rows}
        fields={["body"]}
        addLabel={copy.add}
        nameLabel={t.settingsLists.pages.lembretes.titleLabel}
      />
    </div>
  );
}
