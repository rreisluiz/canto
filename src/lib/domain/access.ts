import type { AppRole, MinistryArea } from "./types";

/** A ministry or group I lead (`ministry_members.is_leader`), with its area. */
export type Leadership = { ministryId: string; area: MinistryArea | null };

/** What I may manage, mirroring the SQL helpers (`is_leader`, `can_edit_ministry`). */
export type Access = {
  personId: string;
  isAdmin: boolean;
  /** Ids of the ministries and groups I lead. */
  leads: string[];
  /** Secretaria: registers people and edits their contacts (`is_secretary()`). */
  isSecretary: boolean;
  /** Reaches /gestao: admin or a leader of anything (`is_leader()`). */
  canManage: boolean;
  /** Registers people and edits their name, contacts, notes and photo: Secretaria + admin. */
  editsPeople: boolean;
  /** Opens Pessoas: leaders (read), Secretaria and admin. */
  seesPeople: boolean;
  /** Edits the Louvor area (schedule, songs, repertoire): its leaders + admin. */
  editsWorship: boolean;
  /** Edits the Mídia e Comunicação area (schedule, avisos): its leaders + admin. */
  editsMedia: boolean;
  /** Writes the message theme: leaders of the sermon position's ministry + admin. */
  editsSermon: boolean;
};

/**
 * My access from my global role and the ministries I lead. Secretaria edits
 * people (Pessoas) and nothing else by its role. An admin edits every area; a leader edits only the area of the ministry they lead, and
 * the theme when they lead the ministry of the sermon position
 * (`sermonMinistryId`, like `can_edit_sermon`).
 */
export function accessOf(
  person: { id: string; role: AppRole },
  leaderships: readonly Leadership[],
  sermonMinistryId: string | null = null,
): Access {
  const isAdmin = person.role === "admin";
  const isSecretary = person.role === "secretary";
  const canManage = isAdmin || leaderships.length > 0;
  const leadsArea = (area: MinistryArea) => leaderships.some((l) => l.area === area);
  return {
    personId: person.id,
    isAdmin,
    leads: leaderships.map((l) => l.ministryId),
    isSecretary,
    canManage,
    editsPeople: isAdmin || isSecretary,
    seesPeople: canManage || isSecretary,
    editsWorship: isAdmin || leadsArea("worship"),
    editsMedia: isAdmin || leadsArea("media"),
    editsSermon:
      isAdmin ||
      (sermonMinistryId !== null && leaderships.some((l) => l.ministryId === sermonMinistryId)),
  };
}

/**
 * Whether I edit, move and cancel an event (Editar · Cancelar) and its
 * program's structure: its organizer and admin, and on a fixed celebration
 * (`fixed`: made from the Saturday schedule) any leader, like
 * `can_edit_event`. Seeing an event never gives this.
 */
export function canEditEvent(
  access: Pick<Access, "personId" | "isAdmin" | "leads">,
  organizerId: string | null,
  fixed = false,
): boolean {
  return (
    access.isAdmin ||
    (organizerId !== null && organizerId === access.personId) ||
    (fixed && access.leads.length > 0)
  );
}

/**
 * Whether I manage a ministry's part of any event (its assignments): its
 * leaders and admin, like `can_edit_ministry`.
 */
export function canEditMinistry(
  access: Pick<Access, "isAdmin" | "leads">,
  ministryId: string,
): boolean {
  return access.isAdmin || access.leads.includes(ministryId);
}

/**
 * Whether I can change something in an event's program, so I see "Editar
 * programação": whoever edits its structure (`canEditEvent`), and Louvor
 * leaders (songs).
 */
export function canEditProgram(
  access: Access,
  organizerId: string | null,
  fixed = false,
): boolean {
  return access.editsWorship || canEditEvent(access, organizerId, fixed);
}
