import type { Metadata } from "next";
import { SettingsList } from "@/components/SettingsList";
import { SettingsShell } from "@/components/settings/SettingsShell";
import { loadCategoryRows } from "@/lib/queries/settings";
import { t } from "@/i18n/pt-BR";

const copy = t.settingsLists.pages.categorias;

export const metadata: Metadata = { title: `${copy.title} · ${t.app.name}` };

// Tipos de evento: who sees a new event of each kind, and the program it
// gets. Events that exist never change.
export default function CategoriesPage() {
  return (
    <SettingsShell part="lists" title={copy.title} intro={copy.intro}>
      <Categories />
    </SettingsShell>
  );
}

async function Categories() {
  const { rows, templates } = await loadCategoryRows();
  return (
    <SettingsList
      kind="categorias"
      rows={rows}
      fields={["visibility", "template"]}
      templates={templates}
      addLabel={copy.add}
    />
  );
}
