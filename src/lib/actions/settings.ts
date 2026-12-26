"use server";

import { z } from "zod";
import { getAccess } from "@/lib/auth";
import { canConfigure } from "@/lib/domain/access";
import { findSimilarNames } from "@/lib/domain/people";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";
import { refreshWithAgenda } from "@/lib/refresh";

/** The lists of Configurações (Step 7.6). */
export type ListKind = "locais" | "categorias" | "tipos" | "modelos" | "grupos" | "formatos" | "lembretes";

const TABLE = {
  locais: "locations",
  categorias: "event_categories",
  tipos: "program_item_types",
  modelos: "program_templates",
  grupos: "worship_groups",
  formatos: "worship_formats",
  lembretes: "general_reminders",
} as const;

/** Worship groups and formats keep their `active` (Slice 2); the others `archived_at`. */
const USES_ACTIVE: readonly ListKind[] = ["grupos", "formatos"];

export type ListItemInput = {
  id: string | null;
  name: string;
  /** Locais: "Aparece na agenda pública". */
  public?: boolean;
  /** Categorias: who sees a new event, and its template. */
  visibility?: "public" | "members" | "team";
  templateId?: string | null;
  /** Lembretes: the text (markdown lite). */
  body?: string;
};

const kindInput = z.enum(["locais", "categorias", "tipos", "modelos", "grupos", "formatos", "lembretes"]);
const itemInput = z.object({
  id: z.uuid().nullable(),
  name: z.string().max(200),
  public: z.boolean().optional(),
  visibility: z.enum(["public", "members", "team"]).optional(),
  templateId: z.uuid().nullable().optional(),
  body: z.string().max(2000).optional(),
});

const { errors } = t.settingsLists;

type Supabase = Awaited<ReturnType<typeof createClient>>;

/**
 * One table of the lists, loosely typed: every list has `id` and
 * `sort_order`, and the values are built per list below (the database
 * checks them: RLS lets only the admin write).
 */
function list(supabase: Supabase, kind: ListKind) {
  return supabase.from(TABLE[kind] as "locations");
}

/** Which part of the settings each list belongs to (`can_configure`). */
const partOf = (kind: ListKind) =>
  kind === "lembretes" ? "reminders" : kind === "modelos" ? "templates" : "lists";

/** A client for who may change this list, else null (RLS checks it too). */
async function configClient(kind: ListKind): Promise<Supabase | null> {
  const access = await getAccess();
  if (!canConfigure(access, partOf(kind))) return null;
  return createClient();
}

/**
 * "Adicionar" and "Guardar" on a list: its name (a reminder's title) and,
 * per list, the place's "Aparece na agenda pública", the category's default
 * visibility and template, the reminder's text. A new one goes last.
 * Null when it worked, else what to say.
 */
export async function saveListItem(kindRaw: ListKind, raw: ListItemInput): Promise<string | null> {
  const kind = kindInput.safeParse(kindRaw);
  const parsed = itemInput.safeParse(raw);
  if (!kind.success || !parsed.success) return errors.generic;
  const input = parsed.data;
  const name = input.name.trim();
  if (name === "" || name.length > (kind.data === "lembretes" ? 120 : 80)) return errors.name;

  const supabase = await configClient(kind.data);
  if (!supabase) return errors.notAllowed;

  // One of each name per list, ignoring accents and case ("Sala 2", "sala 2"),
  // archived ones too: restoring is the way back.
  const { data: existing, error: readError } = await list(supabase, kind.data).select("*");
  if (readError) return errors.generic;
  const named = (existing as unknown as { id: string; name?: string; title?: string }[]).map((row) => ({
    id: row.id,
    name: row.name ?? row.title ?? "",
  }));
  if (findSimilarNames(name, named, input.id).length > 0) return errors.duplicate;

  const values: Record<string, unknown> =
    kind.data === "lembretes" ? { title: name, body: (input.body ?? "").trim() } : { name };
  if (kind.data === "locais" && input.public !== undefined) values.public = input.public;
  if (kind.data === "categorias") {
    if (input.visibility) values.default_visibility = input.visibility;
    if (input.templateId !== undefined) values.default_template_id = input.templateId;
  }

  if (input.id) {
    const { data, error } = await list(supabase, kind.data)
      .update(values as never)
      .eq("id", input.id)
      .select("id");
    if (error) return error.code === "23505" ? errors.duplicate : errors.generic;
    if (data.length === 0) return errors.notAllowed;
  } else {
    const { data: last } = await list(supabase, kind.data)
      .select("sort_order")
      .order("sort_order", { ascending: false })
      .limit(1);
    const { error } = await list(supabase, kind.data).insert({
      ...values,
      sort_order: (last?.[0]?.sort_order ?? 0) + 1,
    } as never);
    if (error) return error.code === "23505" ? errors.duplicate : errors.generic;
  }
  refreshWithAgenda();
  return null;
}

/** A list in its new order (dragged, or ↑ ↓): `sort_order` 1…n; the archived ones follow. */
export async function orderList(kindRaw: ListKind, order: string[]): Promise<string | null> {
  const kind = kindInput.safeParse(kindRaw);
  const ids = z.array(z.uuid()).max(200).safeParse(order);
  if (!kind.success || !ids.success) return errors.generic;
  const supabase = await configClient(kind.data);
  if (!supabase) return errors.notAllowed;
  const { data, error } = await list(supabase, kind.data)
    .select("*")
    .order("sort_order")
    .order("created_at");
  if (error) return errors.generic;
  const rows = data as unknown as { id: string; sort_order: number }[];
  const known = ids.data.filter((id) => rows.some((row) => row.id === id));
  const rest = rows.map((row) => row.id).filter((id) => !known.includes(id));
  for (const [i, rowId] of [...known, ...rest].entries()) {
    if (rows.find((row) => row.id === rowId)?.sort_order === i + 1) continue;
    const { error: moveError } = await list(supabase, kind.data)
      .update({ sort_order: i + 1 } as never)
      .eq("id", rowId);
    if (moveError) return errors.generic;
  }
  refreshWithAgenda();
  return null;
}

/**
 * "Arquivar" / "Restaurar": an archived item leaves the pickers and forms
 * but stays on the events that already use it. Nothing is ever deleted.
 */
export async function setListItemArchived(
  kindRaw: ListKind,
  id: string,
  archived: boolean,
): Promise<string | null> {
  const kind = kindInput.safeParse(kindRaw);
  if (!kind.success || !z.uuid().safeParse(id).success) return errors.generic;
  const supabase = await configClient(kind.data);
  if (!supabase) return errors.notAllowed;
  // The celebrations' category and the fixed schedule's template stay: the
  // Saturdays are made from them.
  if (archived && kind.data === "categorias") {
    const { data } = await supabase.from("event_categories").select("is_worship").eq("id", id).maybeSingle();
    if (data?.is_worship) return errors.worshipCategory;
  }
  if (archived && kind.data === "modelos") {
    const { data } = await supabase.from("fixed_schedules").select("id").eq("template_id", id).limit(1);
    if (data && data.length > 0) return errors.fixedTemplate;
  }
  const values = USES_ACTIVE.includes(kind.data)
    ? { active: !archived }
    : { archived_at: archived ? new Date().toISOString() : null };
  const { data, error } = await list(supabase, kind.data)
    .update(values as never)
    .eq("id", id)
    .select("id");
  if (error || data.length === 0) return errors.generic;
  refreshWithAgenda();
  return null;
}
