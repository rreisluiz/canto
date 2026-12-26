import type { Metadata } from "next";
import { SectionTitle } from "@/components/kit";
import { SettingsList } from "@/components/SettingsList";
import { SettingsShell } from "@/components/settings/SettingsShell";
import { loadWorshipRows } from "@/lib/queries/settings";
import { t } from "@/i18n/pt-BR";

const copy = t.settingsLists.pages.louvor;

export const metadata: Metadata = { title: `${copy.title} · ${t.app.name}` };

// Grupos e formatos do louvor: the choices of "Louvor com …". They keep
// their `active` flag from Slice 2 ("Arquivar" turns it off).
export default function WorshipListsPage() {
  return (
    <SettingsShell part="lists" title={copy.title} intro={copy.intro}>
      <WorshipLists />
    </SettingsShell>
  );
}

async function WorshipLists() {
  const { groups, formats } = await loadWorshipRows();
  return (
    <div className="grid items-start gap-12 xl:grid-cols-2">
      <section>
        <SectionTitle className="mb-3">{copy.groups}</SectionTitle>
        <SettingsList kind="grupos" rows={groups} addLabel={copy.addGroup} />
      </section>
      <section>
        <SectionTitle className="mb-3">{copy.formats}</SectionTitle>
        <SettingsList kind="formatos" rows={formats} addLabel={copy.addFormat} />
      </section>
    </div>
  );
}
