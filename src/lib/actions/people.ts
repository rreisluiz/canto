"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { getAccess } from "@/lib/auth";
import { findSimilarNames, formatPhone } from "@/lib/domain/people";
import {
  canChangeAdmin,
  canEditPerson,
  canEditPhoto,
  parsePersonForm,
  type PersonFormProblem,
  type PersonFormValues,
} from "@/lib/domain/team";
import type { AppRole } from "@/lib/domain/types";
import { PUBLIC_TEXTS_TAG } from "@/lib/queries/tags";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";

/** What a change in Pessoas answers; on "ok" the page has already re-rendered. */
export type PeopleResult = { status: "ok" } | { status: "error"; message: string };

/** "Adicionar pessoa" and the person's form. */
export type SavePersonResult =
  | { status: "ok"; id: string }
  | { status: "invalid"; problems: (PersonFormProblem | "email_taken")[] }
  /** Same name as someone already registered: the form asks "Adicionar mesmo assim". */
  | { status: "duplicate"; matches: { id: string; name: string }[] }
  | { status: "error"; message: string };

const { errors } = t.people;
const fail = (message: string) => ({ status: "error", message }) as const;
const failed = fail(errors.generic);
const ok = (): PeopleResult => {
  refresh();
  return { status: "ok" };
};
// unique (email)
const UNIQUE_VIOLATION = "23505";
// people_guard and ministry guards
const NOT_ALLOWED = "42501";

const PHOTO_TYPES = ["image/webp", "image/jpeg", "image/png"];
/** The bucket's own limit (the browser sends about 20 KB). */
const PHOTO_MAX_BYTES = 512 * 1024;

const personForm = z.object({
  personId: z.uuid().nullable(),
  name: z.string().max(120),
  phone: z.string().max(40),
  email: z.string().max(200),
  notes: z.string().max(1000),
  /** "Adicionar mesmo assim" after the duplicate warning. */
  force: z.boolean(),
});

/**
 * "Adicionar pessoa" (no `personId`) and "Guardar" on a person: Secretaria
 * and admin only (RLS and `people_guard` too). Name only is enough; the
 * phone is saved the usual way ("(11) 98877-4410"), the email in lower
 * case. A new person with the same name as someone registered ("Andrea" /
 * "Andréa") comes back as "duplicate" until `force`; the email of a login
 * can't change (the guard refuses).
 */
export async function savePerson(
  raw: PersonFormValues & { personId: string | null; force: boolean },
): Promise<SavePersonResult> {
  const parsed = personForm.safeParse(raw);
  if (!parsed.success) return failed;
  const { personId, force, ...values } = parsed.data;

  const access = await getAccess();
  if (!canEditPerson(access)) return fail(errors.notAllowed);

  const form = parsePersonForm(values);
  if (!form.ok) return { status: "invalid", problems: form.problems };
  const fields = { ...form.fields, phone: form.fields.phone && formatPhone(form.fields.phone) };

  const supabase = await createClient();
  if (personId === null && !force) {
    const { data: people, error } = await supabase.from("people").select("id, name");
    if (error) return failed;
    const matches = findSimilarNames(fields.name, people);
    if (matches.length > 0) return { status: "duplicate", matches };
  }

  const id = personId ?? crypto.randomUUID();
  const { data, error } =
    personId === null
      ? await supabase.from("people").insert({ id, ...fields }).select("id")
      : await supabase.from("people").update(fields).eq("id", personId).select("id");
  if (error?.code === UNIQUE_VIOLATION) return { status: "invalid", problems: ["email_taken"] };
  if (error?.code === NOT_ALLOWED) return fail(errors.emailIsLogin);
  if (error || data.length === 0) return failed;
  refresh();
  return { status: "ok", id };
}

/**
 * "Meu perfil": my own phone (the only field a person changes about
 * themself besides the photo; RLS and `people_guard` allow just that).
 */
export async function saveMyPhone(raw: { phone: string }): Promise<PeopleResult> {
  const parsed = z.object({ phone: z.string().max(40) }).safeParse(raw);
  if (!parsed.success) return failed;
  const phone = parsed.data.phone.trim();
  if (phone !== "" && phone.replace(/\D/g, "").length < 10) {
    return fail(t.people.form.problems.phone_invalid);
  }

  const access = await getAccess();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("people")
    .update({ phone: phone === "" ? null : formatPhone(phone) })
    .eq("id", access.personId)
    .select("id");
  if (error || data.length === 0) return failed;
  return ok();
}

/** "Posso assinar textos na página pública": my name shown to visitors, or not (LGPD: dated, any time). */
export async function setPublicAuthor(allow: boolean): Promise<PeopleResult> {
  const access = await getAccess();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("people")
    .update({ public_author_at: allow === true ? new Date().toISOString() : null })
    .eq("id", access.personId)
    .select("id");
  if (error || data.length === 0) return failed;
  // Taking the name back is immediate on the public pages.
  updateTag(PUBLIC_TEXTS_TAG);
  return ok();
}

/**
 * A new photo, already cropped and shrunk by the browser (`squareCrop`):
 * Secretaria and admin for anyone, each person for themself (Storage and
 * people RLS too). Saved under a new address, then the old file goes.
 */
export async function setPersonPhoto(formData: FormData): Promise<PeopleResult> {
  const personId = formData.get("personId");
  const photo = formData.get("photo");
  if (!z.uuid().safeParse(personId).success || !(photo instanceof File)) return failed;
  if (!PHOTO_TYPES.includes(photo.type) || photo.size === 0 || photo.size > PHOTO_MAX_BYTES) {
    return fail(t.people.photo.errors.notImage);
  }
  const id = personId as string;

  const access = await getAccess();
  if (!canEditPhoto(access, id)) return fail(errors.notAllowed);

  const supabase = await createClient();
  const { data: person, error: readError } = await supabase
    .from("people")
    .select("photo_path")
    .eq("id", id)
    .maybeSingle();
  if (readError || !person) return failed;

  const path = `${id}/${crypto.randomUUID()}`;
  const upload = await supabase.storage
    .from("fotos")
    .upload(path, photo, { contentType: photo.type, upsert: false });
  if (upload.error) return fail(t.people.photo.errors.generic);

  const { data, error } = await supabase
    .from("people")
    .update({ photo_path: path })
    .eq("id", id)
    .select("id");
  if (error || data.length === 0) {
    await supabase.storage.from("fotos").remove([path]);
    return fail(t.people.photo.errors.generic);
  }
  if (person.photo_path) await supabase.storage.from("fotos").remove([person.photo_path]);
  return ok();
}

/** "Remover foto": back to the initials. Same rights as a new photo. */
export async function removePersonPhoto(raw: { personId: string }): Promise<PeopleResult> {
  const parsed = z.object({ personId: z.uuid() }).safeParse(raw);
  if (!parsed.success) return failed;
  const { personId } = parsed.data;

  const access = await getAccess();
  if (!canEditPhoto(access, personId)) return fail(errors.notAllowed);

  const supabase = await createClient();
  const { data: person } = await supabase
    .from("people")
    .select("photo_path")
    .eq("id", personId)
    .maybeSingle();
  if (!person) return failed;
  const { data, error } = await supabase
    .from("people")
    .update({ photo_path: null })
    .eq("id", personId)
    .select("id");
  if (error || data.length === 0) return failed;
  if (person.photo_path) await supabase.storage.from("fotos").remove([person.photo_path]);
  return ok();
}

const adminChange = z.object({
  personId: z.uuid(),
  role: z.enum(["admin", "director", "secretary", "member"]),
  active: z.boolean(),
});

/**
 * Papel (Membro · Secretaria · Administrador) and Desativar / Reativar:
 * admin only; the last active admin stays an active admin
 * (`canChangeAdmin`, and `people_guard` in the database).
 */
export async function setPersonAccess(raw: {
  personId: string;
  role: AppRole;
  active: boolean;
}): Promise<PeopleResult> {
  const parsed = adminChange.safeParse(raw);
  if (!parsed.success) return failed;
  const { personId, role, active } = parsed.data;

  const access = await getAccess();
  if (!access.isAdmin) return fail(errors.adminOnly);

  const supabase = await createClient();
  const [{ data: person }, { data: admins, error: adminsError }] = await Promise.all([
    supabase.from("people").select("id, role").eq("id", personId).maybeSingle(),
    supabase
      .from("people")
      .select("id")
      .eq("role", "admin")
      .eq("active", true)
      .not("user_id", "is", null),
  ]);
  if (!person || adminsError) return failed;
  if (!canChangeAdmin(access, person, { role, active }, admins.map((a) => a.id))) {
    return fail(errors.lastAdmin);
  }

  const { data, error } = await supabase
    .from("people")
    .update({ role, active })
    .eq("id", personId)
    .select("id");
  if (error?.code === NOT_ALLOWED) return fail(errors.lastAdmin);
  if (error || data.length === 0) return failed;
  return ok();
}
