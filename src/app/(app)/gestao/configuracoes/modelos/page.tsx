import type { Metadata } from "next";
import { SettingsList } from "@/components/SettingsList";
import { SettingsShell } from "@/components/settings/SettingsShell";
import { loadTemplateRows } from "@/lib/queries/settings";
import { t } from "@/i18n/pt-BR";

const copy = t.settingsLists.pages.modelos;

export const metadata: Metadata = { title: `${copy.title} · ${t.app.name}` };

// Outros modelos: the programs a new event gets from its kind.
export default function TemplatesPage() {
  return (
    <SettingsShell part="templates" title={copy.title} intro={copy.intro}>
      <Templates />
    </SettingsShell>
  );
}

async function Templates() {
  const rows = await loadTemplateRows();
  return <SettingsList kind="modelos" rows={rows} addLabel={copy.add} />;
}
