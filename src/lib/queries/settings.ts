import "server-only";
import type { SettingsRow } from "@/components/SettingsList";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";

// The Configurações lists (Step 7.6), as the admin edits them: archived
// ones too, in their order. RLS: members read every list; the admin writes.

const { pages } = t.settingsLists;

const fail = (what: string, message: string) => {
  throw new Error(`${what}: ${message}`);
};

export async function loadLocationRows(): Promise<SettingsRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("locations")
    .select("id, name, public, archived_at")
    .order("sort_order")
    .order("name");
  if (error) fail("Locations", error.message);
  return (data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    archived: row.archived_at !== null,
    public: row.public,
    detail: row.public ? null : pages.locais.notPublic,
  }));
}

export async function loadCategoryRows(): Promise<{
  rows: SettingsRow[];
  templates: { id: string; name: string }[];
}> {
  const supabase = await createClient();
  const [categories, templates] = await Promise.all([
    supabase
      .from("event_categories")
      .select("id, name, is_worship, default_visibility, default_template_id, archived_at, template:program_templates(name)")
      .order("sort_order")
      .order("name"),
    supabase.from("program_templates").select("id, name, archived_at").order("sort_order").order("name"),
  ]);
  if (categories.error) fail("Categories", categories.error.message);
  if (templates.error) fail("Templates", templates.error.message);
  const used = new Set((categories.data ?? []).map((c) => c.default_template_id));
  return {
    rows: (categories.data ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      archived: row.archived_at !== null,
      // The celebrations' category (`is_worship`), unless its name already says it.
      tag: row.is_worship && row.name !== pages.categorias.worship ? pages.categorias.worship : null,
      visibility: row.default_visibility === "ministry" ? "team" : row.default_visibility,
      templateId: row.default_template_id,
      detail: [t.eventVisibility[row.default_visibility], row.template?.name ?? pages.categorias.noTemplate].join(" · "),
    })),
    // An archived template stays listed only where a category still uses it.
    templates: (templates.data ?? [])
      .filter((template) => template.archived_at === null || used.has(template.id))
      .map(({ id, name }) => ({ id, name })),
  };
}

export async function loadItemTypeRows(): Promise<SettingsRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("program_item_types")
    .select("id, name, archived_at")
    .order("sort_order")
    .order("name");
  if (error) fail("Item types", error.message);
  return (data ?? []).map((row) => ({ id: row.id, name: row.name, archived: row.archived_at !== null }));
}

export async function loadTemplateRows(): Promise<SettingsRow[]> {
  const supabase = await createClient();
  const [templates, schedules] = await Promise.all([
    supabase
      .from("program_templates")
      .select("id, name, archived_at, items:program_template_items(id)")
      .order("sort_order")
      .order("name"),
    supabase.from("fixed_schedules").select("template_id"),
  ]);
  if (templates.error) fail("Templates", templates.error.message);
  if (schedules.error) fail("Schedules", schedules.error.message);
  const fixed = new Set((schedules.data ?? []).map((s) => s.template_id));
  return (templates.data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    archived: row.archived_at !== null,
    tag: fixed.has(row.id) ? pages.modelos.saturday : null,
    detail: pages.modelos.items(row.items.length),
    link: {
      href: fixed.has(row.id) ? "/gestao/configuracoes/celebracao" : `/gestao/configuracoes/modelos/${row.id}`,
      label: pages.modelos.editProgram,
    },
  }));
}

export async function loadWorshipRows(): Promise<{ groups: SettingsRow[]; formats: SettingsRow[] }> {
  const supabase = await createClient();
  const [groups, formats] = await Promise.all([
    supabase.from("worship_groups").select("id, name, active").order("sort_order").order("name"),
    supabase.from("worship_formats").select("id, name, active").order("sort_order").order("name"),
  ]);
  if (groups.error) fail("Worship groups", groups.error.message);
  if (formats.error) fail("Worship formats", formats.error.message);
  const rows = (list: { id: string; name: string; active: boolean }[] | null) =>
    (list ?? []).map((row) => ({ id: row.id, name: row.name, archived: !row.active }));
  return { groups: rows(groups.data), formats: rows(formats.data) };
}

export async function loadReminderRows(): Promise<SettingsRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("general_reminders")
    .select("id, title, body, archived_at")
    .order("sort_order")
    .order("created_at");
  if (error) fail("Reminders", error.message);
  return (data ?? []).map((row) => ({
    id: row.id,
    name: row.title,
    archived: row.archived_at !== null,
    body: row.body,
    detail: row.body.split("\n")[0]?.slice(0, 120) || null,
  }));
}

/** The general reminders everyone serving sees (Minhas escalas): not archived, in order. */
export async function loadGeneralReminders(): Promise<{ id: string; title: string; body: string }[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("general_reminders")
    .select("id, title, body")
    .is("archived_at", null)
    .order("sort_order")
    .order("created_at");
  if (error) fail("Reminders", error.message);
  return data ?? [];
}

export type StorageData = {
  buckets: { bucket: string; files: number; bytes: number }[];
  biggest: {
    id: string;
    label: string;
    sizeBytes: number;
    parent: "song" | "day_song" | "item" | "event";
    parentTitle: string;
    href: string | null;
  }[];
};

/** Storage used per bucket and the 10 biggest files with where they are used (admin). */
export async function loadStorage(): Promise<StorageData> {
  const supabase = await createClient();
  const [usage, biggest] = await Promise.all([
    supabase.rpc("storage_usage"),
    supabase.rpc("biggest_attachments", { n: 10 }),
  ]);
  if (usage.error) fail("Storage", usage.error.message);
  if (biggest.error) fail("Storage", biggest.error.message);
  return {
    buckets: (usage.data ?? []).map((row) => ({
      bucket: row.bucket,
      files: Number(row.files),
      bytes: Number(row.bytes),
    })),
    biggest: (biggest.data ?? []).map((row) => {
      const parent = (["song", "day_song", "item", "event"] as const).find((p) => p === row.parent) ?? "event";
      return {
        id: row.id,
        label: row.label,
        sizeBytes: Number(row.size_bytes ?? 0),
        parent,
        parentTitle: row.parent_title ?? "",
        href:
          parent === "song" && row.song_id
            ? `/gestao/louvor?aba=repertorio&editar=${row.song_id}`
            : row.event_id
              ? `/gestao/programacao/${row.event_id}`
              : null,
      };
    }),
  };
}
