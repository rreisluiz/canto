"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { getAccess } from "@/lib/auth";
import { canConfigure, canEditMinistry } from "@/lib/domain/access";
import { canChangeLeader, canRemoveFromTeam } from "@/lib/domain/team";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";

/** What a change in Ministérios e grupos answers; on "ok" the page has re-rendered. */
export type TeamResult = { status: "ok"; id?: string } | { status: "error"; message: string };

const { errors } = t.teams;
const fail = (message: string): TeamResult => ({ status: "error", message });
const failed = fail(errors.generic);
const ok = (id?: string): TeamResult => {
  refresh();
  return { status: "ok", id };
};
// ministry_members_guard: the last leader stays
const NOT_ALLOWED = "42501";
// unique (person, ministry) / (person, position): already there
const UNIQUE_VIOLATION = "23505";

const member = z.object({ ministryId: z.uuid(), personId: z.uuid() });
const name = z.string().trim().min(1).max(80);

/** The leaders of a ministry or group now, for the last-leader rule. */
async function leadersOf(ministryId: string): Promise<string[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ministry_members")
    .select("person_id")
    .eq("ministry_id", ministryId)
    .eq("is_leader", true);
  return error ? null : data.map((row) => row.person_id);
}

/**
 * "Adicionar pessoa ao …": a person already registered (the picker), as a
 * member. Only that ministry's or group's leaders and admin (RLS too).
 */
export async function addToTeam(raw: { ministryId: string; personId: string }): Promise<TeamResult> {
  const parsed = member.safeParse(raw);
  if (!parsed.success) return failed;
  const { ministryId, personId } = parsed.data;
  const access = await getAccess();
  if (!canEditMinistry(access, ministryId)) return fail(errors.notAllowed);

  const supabase = await createClient();
  const { error } = await supabase
    .from("ministry_members")
    .insert({ ministry_id: ministryId, person_id: personId });
  if (error && error.code !== UNIQUE_VIOLATION) return failed;
  return ok();
}

/**
 * The "Líder" checkbox: its leaders and admin; a leader never takes away
 * the last leader (`canChangeLeader`, and the database guard). Someone
 * with only a position here becomes a member first.
 */
export async function setTeamLeader(raw: {
  ministryId: string;
  personId: string;
  isLeader: boolean;
}): Promise<TeamResult> {
  const parsed = member.extend({ isLeader: z.boolean() }).safeParse(raw);
  if (!parsed.success) return failed;
  const { ministryId, personId, isLeader } = parsed.data;
  const [access, leaders] = await Promise.all([getAccess(), leadersOf(ministryId)]);
  if (!leaders) return failed;
  if (!canEditMinistry(access, ministryId)) return fail(errors.notAllowed);
  if (!canChangeLeader(access, ministryId, leaders, personId, isLeader)) {
    return fail(errors.lastLeader);
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("ministry_members")
    .upsert(
      { ministry_id: ministryId, person_id: personId, is_leader: isLeader },
      { onConflict: "person_id,ministry_id" },
    );
  if (error?.code === NOT_ALLOWED) return fail(errors.lastLeader);
  if (error) return failed;
  return ok();
}

/**
 * A position's checkbox ("Vocal"): who fills it (`person_positions`), what
 * Escalar lists first. Its ministry's leaders and admin. Marking one also
 * makes the person a member there, so they show in the team.
 */
export async function setPersonPosition(raw: {
  positionId: string;
  personId: string;
  fills: boolean;
}): Promise<TeamResult> {
  const parsed = z
    .object({ positionId: z.uuid(), personId: z.uuid(), fills: z.boolean() })
    .safeParse(raw);
  if (!parsed.success) return failed;
  const { positionId, personId, fills } = parsed.data;

  const supabase = await createClient();
  const [access, position] = await Promise.all([
    getAccess(),
    supabase.from("positions").select("ministry_id").eq("id", positionId).maybeSingle(),
  ]);
  if (position.error || !position.data) return failed;
  const ministryId = position.data.ministry_id;
  if (!canEditMinistry(access, ministryId)) return fail(errors.notAllowed);

  if (fills) {
    const membership = await supabase
      .from("ministry_members")
      .insert({ ministry_id: ministryId, person_id: personId });
    if (membership.error && membership.error.code !== UNIQUE_VIOLATION) return failed;
    const { error } = await supabase
      .from("person_positions")
      .insert({ position_id: positionId, person_id: personId });
    if (error && error.code !== UNIQUE_VIOLATION) return failed;
  } else {
    const { error } = await supabase
      .from("person_positions")
      .delete()
      .eq("position_id", positionId)
      .eq("person_id", personId);
    if (error) return failed;
  }
  return ok();
}

/**
 * "Remover" (asked first): the membership and the positions there
 * (`remove_from_ministry`). Its leaders and admin; the last leader stays
 * unless the admin removes them.
 */
export async function removeFromTeam(raw: {
  ministryId: string;
  personId: string;
}): Promise<TeamResult> {
  const parsed = member.safeParse(raw);
  if (!parsed.success) return failed;
  const { ministryId, personId } = parsed.data;
  const [access, leaders] = await Promise.all([getAccess(), leadersOf(ministryId)]);
  if (!leaders) return failed;
  if (!canEditMinistry(access, ministryId)) return fail(errors.notAllowed);
  if (!canRemoveFromTeam(access, ministryId, leaders, personId)) return fail(errors.lastLeader);

  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_from_ministry", {
    person: personId,
    ministry: ministryId,
  });
  if (error?.code === NOT_ALLOWED) return fail(errors.lastLeader);
  if (error) return failed;
  return ok();
}

/** "+ Novo grupo" (admin): a ministry with no positions. Answers its id. */
export async function createGroup(raw: { name: string }): Promise<TeamResult> {
  const parsed = z.object({ name }).safeParse(raw);
  if (!parsed.success) return fail(errors.nameRequired);
  const access = await getAccess();
  if (!canConfigure(access, "ministries")) return fail(errors.adminOnly);

  const supabase = await createClient();
  const id = crypto.randomUUID();
  const { error } = await supabase.from("ministries").insert({ id, name: parsed.data.name });
  if (error) return failed;
  return ok(id);
}

/** "+ Função" (admin): a new position at the end of a ministry's list. */
export async function addPosition(raw: { ministryId: string; name: string }): Promise<TeamResult> {
  const parsed = z.object({ ministryId: z.uuid(), name }).safeParse(raw);
  if (!parsed.success) return fail(errors.nameRequired);
  const access = await getAccess();
  if (!canConfigure(access, "ministries")) return fail(errors.adminOnly);

  const supabase = await createClient();
  const { data: last, error: readError } = await supabase
    .from("positions")
    .select("sort_order")
    .eq("ministry_id", parsed.data.ministryId)
    .order("sort_order", { ascending: false })
    .limit(1);
  if (readError) return failed;
  const { error } = await supabase.from("positions").insert({
    ministry_id: parsed.data.ministryId,
    name: parsed.data.name,
    sort_order: (last[0]?.sort_order ?? 0) + 1,
  });
  if (error) return failed;
  return ok();
}

/** Renomear a position (admin): everywhere it shows, old escalas too. */
export async function renamePosition(raw: { positionId: string; name: string }): Promise<TeamResult> {
  const parsed = z.object({ positionId: z.uuid(), name }).safeParse(raw);
  if (!parsed.success) return fail(errors.nameRequired);
  const access = await getAccess();
  if (!canConfigure(access, "ministries")) return fail(errors.adminOnly);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("positions")
    .update({ name: parsed.data.name })
    .eq("id", parsed.data.positionId)
    .select("id");
  if (error || data.length === 0) return failed;
  return ok();
}

/**
 * "Salvar orientações": a ministry's Orientações (one per line), shown to
 * the people serving in it (Minhas escalas, the celebration). Its leaders
 * and admin; `ministries_guard` lets a leader change only this column.
 */
export async function saveGuidelines(raw: { ministryId: string; guidelines: string }): Promise<TeamResult> {
  const parsed = z
    .object({ ministryId: z.uuid(), guidelines: z.string().max(2000) })
    .safeParse(raw);
  if (!parsed.success) return failed;
  const access = await getAccess();
  if (!canEditMinistry(access, parsed.data.ministryId)) return fail(t.guidelinesEditor.notAllowed);
  const text = parsed.data.guidelines.trim();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ministries")
    .update({ guidelines: text === "" ? null : text })
    .eq("id", parsed.data.ministryId)
    .select("id");
  if (error || data.length === 0) return failed;
  return ok();
}
