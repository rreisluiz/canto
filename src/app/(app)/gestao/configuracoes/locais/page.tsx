import type { Metadata } from "next";
import { SettingsList } from "@/components/SettingsList";
import { SettingsShell } from "@/components/settings/SettingsShell";
import { loadLocationRows } from "@/lib/queries/settings";
import { t } from "@/i18n/pt-BR";

const copy = t.settingsLists.pages.locais;

export const metadata: Metadata = { title: `${copy.title} · ${t.app.name}` };

// Espaços: where things happen, and whether each one shows on the public agenda.
export default function SpacesPage() {
  return (
    <SettingsShell part="lists" title={copy.title} intro={copy.intro}>
      <Spaces />
    </SettingsShell>
  );
}

async function Spaces() {
  const rows = await loadLocationRows();
  return <SettingsList kind="locais" rows={rows} fields={["public"]} addLabel={copy.add} />;
}
