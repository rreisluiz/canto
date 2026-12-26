import type { Metadata } from "next";
import { SettingsList } from "@/components/SettingsList";
import { SettingsShell } from "@/components/settings/SettingsShell";
import { loadItemTypeRows } from "@/lib/queries/settings";
import { t } from "@/i18n/pt-BR";

const copy = t.settingsLists.pages.tipos;

export const metadata: Metadata = { title: `${copy.title} · ${t.app.name}` };

// Tipos de item: the labels of program items.
export default function ItemTypesPage() {
  return (
    <SettingsShell part="lists" title={copy.title} intro={copy.intro}>
      <ItemTypes />
    </SettingsShell>
  );
}

async function ItemTypes() {
  const rows = await loadItemTypeRows();
  return <SettingsList kind="tipos" rows={rows} addLabel={copy.add} />;
}
