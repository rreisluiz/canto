import { t } from "@/i18n/pt-BR";
import { hasGrant, type Access } from "./access";
import { canEditMinistry } from "./access";
import type { PersonAccess } from "./people";
import { normalizeName } from "./people";
import type { AppRole } from "./types";

// Who changes what in Pessoas and Ministérios e grupos (developer,
// 2026-10-19). The same rules live in SQL (`people_guard`,
// `ministry_members_guard`, `can_invite`); these decide what the screens offer.

/** Registers people and edits their name, contacts, notes and photo: Secretaria and admin. */
export function canEditPerson(access: Pick<Access, "editsPeople">): boolean {
  return access.editsPeople;
}

/** Changes a photo: Secretaria and admin, and the person their own. */
export function canEditPhoto(
  access: Pick<Access, "editsPeople" | "personId">,
  personId: string,
): boolean {
  return access.editsPeople || access.personId === personId;
}

/**
 * Whether I may make someone Líder of a ministry or group, or stop them
 * being one (also by removing them): its leaders and admin; a leader never
 * takes away the last leader (`leaderIds`: its leaders now), the admin can.
 */
export function canChangeLeader(
  access: Pick<Access, "isAdmin" | "leads" | "grants">,
  ministryId: string,
  leaderIds: readonly string[],
  personId: string,
  makeLeader: boolean,
): boolean {
  if (!canEditMinistry(access, ministryId)) return false;
  if (makeLeader || access.isAdmin) return true;
  return !leaderIds.includes(personId) || leaderIds.length > 1;
}

/**
 * Whether I may remove someone from a ministry or group: like taking away
 * their Líder (the last leader stays, unless the admin removes them).
 */
export function canRemoveFromTeam(
  access: Pick<Access, "isAdmin" | "leads" | "grants">,
  ministryId: string,
  leaderIds: readonly string[],
  personId: string,
): boolean {
  return canChangeLeader(access, ministryId, leaderIds, personId, false);
}

/**
 * Whether I may give someone a role (only the technical admin) or
 * deactivate them (`role` unchanged, `active` false; the director too,
 * except a technical admin). The last active technical admin with a login
 * stays one, or nobody could give access again.
 */
export function canChangeAdmin(
  access: Pick<Access, "isAdmin" | "isSystem">,
  person: { id: string; role: AppRole },
  change: { role: AppRole; active: boolean },
  activeAdminIds: readonly string[],
): boolean {
  if (!access.isAdmin) return false;
  const changesRole = person.role !== change.role;
  if (!access.isSystem && (changesRole || person.role === "admin")) return false;
  const losesAdmin = person.role === "admin" && (change.role !== "admin" || !change.active);
  return !losesAdmin || activeAdminIds.some((id) => id !== person.id);
}

/**
 * "Convidar para o app": admin, or a leader of a ministry or group the
 * person belongs to (`personMinistryIds`), like `can_invite`.
 */
export function canInvitePerson(
  access: Pick<Access, "isAdmin" | "leads" | "grants">,
  personMinistryIds: readonly string[],
): boolean {
  return (
    access.isAdmin ||
    hasGrant(access.grants, "people", "edit") ||
    personMinistryIds.some((id) => access.leads.includes(id))
  );
}

/**
 * What the invite button says for a person: "Convidar para o app" (no
 * login, has an email), "Reenviar convite" (invited, never signed in),
 * "needs_email" (no login, no email: say how), or nothing (signed in, or
 * deactivated).
 */
export function inviteOffer(person: {
  email: string | null;
  access: PersonAccess;
  active: boolean;
}): "invite" | "resend" | "needs_email" | null {
  if (!person.active || person.access === "active") return null;
  if (person.access === "invited") return "resend";
  return person.email ? "invite" : "needs_email";
}

/** One row of a team in Ministérios e grupos. */
export type TeamRow = {
  personId: string;
  name: string;
  photoPath: string | null;
  active: boolean;
  isLeader: boolean;
  /** Positions of this ministry the person fills. */
  positionIds: string[];
};

/**
 * A ministry's or group's team: everyone with a membership, and everyone
 * with one of its positions (`person_positions`) even without one, each
 * once, with their positions here. Leaders first, then by name (pt-BR).
 */
export function teamRows(
  members: readonly { personId: string; name: string; photoPath: string | null; active: boolean; isLeader: boolean }[],
  positionHolders: readonly { personId: string; name: string; photoPath: string | null; active: boolean; positionId: string }[],
): TeamRow[] {
  const rows = new Map<string, TeamRow>();
  for (const m of members) {
    rows.set(m.personId, { ...m, positionIds: [] });
  }
  for (const holder of positionHolders) {
    const row = rows.get(holder.personId) ?? {
      personId: holder.personId,
      name: holder.name,
      photoPath: holder.photoPath,
      active: holder.active,
      isLeader: false,
      positionIds: [],
    };
    if (!row.positionIds.includes(holder.positionId)) row.positionIds.push(holder.positionId);
    rows.set(holder.personId, row);
  }
  return [...rows.values()].sort(
    (a, b) => Number(b.isLeader) - Number(a.isLeader) || a.name.localeCompare(b.name, "pt-BR"),
  );
}

/** The fields of "+ Adicionar pessoa" and the person's form in Pessoas. */
export type PersonFormValues = { name: string; phone: string; email: string; notes: string };

export type PersonFields = {
  name: string;
  phone: string | null;
  email: string | null;
  notes: string | null;
};

export type PersonFormProblem = "name_required" | "phone_invalid" | "email_invalid";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Checks a person's form: a name is required (spaces trimmed and
 * collapsed); phone, email and notes are optional. A phone needs at least
 * 10 digits (DDD + number, or a number from abroad with "+"); the email is
 * saved in lower case.
 */
export function parsePersonForm(
  values: PersonFormValues,
): { ok: true; fields: PersonFields } | { ok: false; problems: PersonFormProblem[] } {
  const name = values.name.trim().replace(/\s+/g, " ");
  const phone = values.phone.trim();
  const email = values.email.trim().toLowerCase();
  const notes = values.notes.trim();

  const problems: PersonFormProblem[] = [];
  if (normalizeName(name) === "") problems.push("name_required");
  if (phone !== "" && phone.replace(/\D/g, "").length < 10) problems.push("phone_invalid");
  if (email !== "" && !EMAIL.test(email)) problems.push("email_invalid");
  if (problems.length > 0) return { ok: false, problems };

  return {
    ok: true,
    fields: {
      name,
      phone: phone === "" ? null : phone,
      email: email === "" ? null : email,
      notes: notes === "" ? null : notes,
    },
  };
}

/**
 * A person's ministries and groups in one line, for the Pessoas list:
 * "Louvor (líder) · Ministração, Vocal; Liderança geral".
 */
export function teamsLine(
  teams: readonly { name: string; isLeader: boolean; positions: readonly string[] }[],
): string {
  return teams
    .map((team) => {
      const name = team.isLeader ? `${team.name} (${t.people.leaderTag})` : team.name;
      return team.positions.length > 0 ? `${name} · ${team.positions.join(", ")}` : name;
    })
    .join("; ");
}
