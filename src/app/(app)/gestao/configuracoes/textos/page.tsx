import type { Metadata } from "next";
import { SettingsShell } from "@/components/settings/SettingsShell";
import { SiteTextsForm } from "@/components/settings/SiteTextsForm";
import { toSiteTexts } from "@/lib/domain/site-texts";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";

const copy = t.siteTexts;

export const metadata: Metadata = { title: `${copy.title} · ${t.app.name}` };

// The public page's own words: what a celebration is like, the address, the
// community's sentence. Nothing here is fixed in code.
export default function SiteTextsPage() {
  return (
    <SettingsShell part="texts" title={copy.title} intro={copy.intro}>
      <SiteTexts />
    </SettingsShell>
  );
}

async function SiteTexts() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("site_texts").select("key, body");
  if (error) throw new Error(`Site texts: ${error.message}`);
  return <SiteTextsForm texts={toSiteTexts(data)} />;
}
