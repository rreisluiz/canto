import type { Metadata } from "next";
import { SettingsList } from "@/components/SettingsList";
import { SettingsShell } from "@/components/settings/SettingsShell";
import { loadReminderRows } from "@/lib/queries/settings";
import { t } from "@/i18n/pt-BR";

const copy = t.settingsLists.pages.lembretes;

export const metadata: Metadata = { title: `${copy.title} · ${t.app.name}` };

// Lembretes gerais: short texts for everyone who serves, in Minhas escalas.
export default function RemindersPage() {
  return (
    <SettingsShell part="reminders" title={copy.title} intro={copy.intro}>
      <Reminders />
    </SettingsShell>
  );
}

async function Reminders() {
  const rows = await loadReminderRows();
  return (
    <SettingsList
      kind="lembretes"
      rows={rows}
      fields={["body"]}
      addLabel={copy.add}
      nameLabel={copy.titleLabel}
    />
  );
}
