import type { AppRole, MinistryArea } from "./types";

/** A ministry or group I lead (`ministry_members.is_leader`), with its area. */
export type Leadership = { ministryId: string; area: MinistryArea | null };

/** What the admin can give to someone besides their role ("Quem pode o quê", enum `access_area`). */
export type AccessArea =
  | "agenda"
  | "celebrations"
  | "sermon"
  | "schedules"
  | "repertoire"
  | "communication"
  | "texts"
  | "people";

export const ACCESS_AREAS: readonly AccessArea[] = [
  "agenda",
  "celebrations",
  "sermon",
  "schedules",
  "repertoire",
  "communication",
  "texts",
  "people",
];

/** Ver · Editar · Publicar (enum `access_level`): each one includes the ones before. */
export type AccessLevel = "view" | "edit" | "publish";

export const ACCESS_LEVELS: readonly AccessLevel[] = ["view", "edit", "publish"];

/** One extra access; `ministryId` only for `schedules` (whose escalas). */
export type Grant = { area: AccessArea; level: AccessLevel; ministryId: string | null };

/** Whether a grant reaches the level asked, like SQL `has_grant`. */
export function hasGrant(
  grants: readonly Grant[],
  area: AccessArea,
  level: AccessLevel,
  ministryId: string | null = null,
): boolean {
  return grants.some(
    (grant) =>
      grant.area === area &&
      ACCESS_LEVELS.indexOf(grant.level) >= ACCESS_LEVELS.indexOf(level) &&
      (area !== "schedules" || ministryId === null || grant.ministryId === ministryId),
  );
}

/** What I may manage, mirroring the SQL helpers (`is_leader`, `can_edit_ministry`). */
export type Access = {
  personId: string;
  /** Runs the community side: the technical admin and the director (`is_admin()`). */
  isAdmin: boolean;
  /** The app's technician: roles, areas, ministries, lists, system (`is_system_admin()`). */
  isSystem: boolean;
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
  /** Writes avisos: Mídia leaders + admin, and who has the area Comunicação. */
  editsCommunication: boolean;
  /** Writes texts of the Canto Diário (their own); `publishesTexts` reviews and publishes all. */
  writesTexts: boolean;
  publishesTexts: boolean;
  /** Creates events, books spaces and plans the year: leaders + admin + area Agenda. */
  editsAgenda: boolean;
  /** Sees any page of Gestão: a leader, Secretaria, or someone given an area. */
  hasManagement: boolean;
  /** What the admin gave me besides my role. */
  grants: Grant[];
};

/**
 * My access from my global role and the ministries I lead. Secretaria edits
 * people (Pessoas) and nothing else by its role. An admin or the director edits
 * every area; a leader edits only the area of the ministry they lead, and the
 * theme when they lead the ministry of the sermon position
 * (`sermonMinistryId`, like `can_edit_sermon`).
 */
export function accessOf(
  person: { id: string; role: AppRole },
  leaderships: readonly Leadership[],
  sermonMinistryId: string | null = null,
  grants: readonly Grant[] = [],
): Access {
  const isSystem = person.role === "admin";
  const isAdmin = isSystem || person.role === "director";
  const isSecretary = person.role === "secretary";
  const canManage = isAdmin || leaderships.length > 0;
  const leadsArea = (area: MinistryArea) => leaderships.some((l) => l.area === area);
  const given = (area: AccessArea, level: AccessLevel) => hasGrant(grants, area, level);
  const editsMedia = isAdmin || leadsArea("media");
  const editsSermon =
    isAdmin ||
    given("sermon", "edit") ||
    (sermonMinistryId !== null && leaderships.some((l) => l.ministryId === sermonMinistryId));
  const editsPeople = isAdmin || isSecretary || given("people", "edit");
  return {
    personId: person.id,
    isAdmin,
    isSystem,
    leads: leaderships.map((l) => l.ministryId),
    isSecretary,
    canManage,
    editsPeople,
    seesPeople: canManage || editsPeople || given("people", "view"),
    editsWorship: isAdmin || leadsArea("worship") || given("repertoire", "edit"),
    editsMedia,
    editsCommunication: editsMedia || given("communication", "edit"),
    writesTexts:
      editsMedia || editsSermon || given("communication", "edit") || given("texts", "edit"),
    publishesTexts: editsMedia || given("texts", "publish"),
    editsAgenda: canManage || given("agenda", "edit"),
    hasManagement: canManage || isSecretary || grants.length > 0,
    grants: [...grants],
    editsSermon,
  };
}

/** The parts of the app somebody configures (SQL `can_configure`). */
export type ConfigPart =
  | "access"
  | "ministries"
  | "lists"
  | "templates"
  | "reminders"
  | "texts"
  | "system";

/**
 * What the director may configure besides running the community. The rest
 * stays with the technical admin. To change the split, change this list and
 * the same one in the SQL function `can_configure`.
 */
export const DIRECTOR_CONFIGURES: readonly ConfigPart[] = ["templates", "reminders", "texts"];

export function canConfigure(
  access: Pick<Access, "isAdmin" | "isSystem">,
  part: ConfigPart,
): boolean {
  return access.isSystem || (access.isAdmin && DIRECTOR_CONFIGURES.includes(part));
}

/**
 * Whether I edit, move and cancel an event (Editar · Cancelar) and its
 * program's structure: its organizer, its coordinator and admin; on a fixed
 * celebration (`fixed`: made from the Saturday schedule) any leader while
 * nobody coordinates it, and who was given the area Celebrações; on a
 * proposal of the year's agenda, whoever plans. Like `can_edit_event`.
 * Seeing an event never gives this.
 */
export function canEditEvent(
  access: Pick<Access, "personId" | "isAdmin" | "leads" | "grants"> &
    Partial<Pick<Access, "editsAgenda">>,
  organizerId: string | null,
  fixed = false,
  extra: { coordinatorId?: string | null; proposed?: boolean } = {},
): boolean {
  const coordinatorId = extra.coordinatorId ?? null;
  return (
    access.isAdmin ||
    (organizerId !== null && organizerId === access.personId) ||
    (coordinatorId !== null && coordinatorId === access.personId) ||
    (fixed &&
      (hasGrant(access.grants, "celebrations", "edit") ||
        (coordinatorId === null && access.leads.length > 0))) ||
    (extra.proposed === true && access.editsAgenda === true)
  );
}

/**
 * Whether I manage a ministry's part of any event (its assignments): its
 * leaders and admin, like `can_edit_ministry`.
 */
export function canEditMinistry(
  access: Pick<Access, "isAdmin" | "leads" | "grants">,
  ministryId: string,
): boolean {
  return (
    access.isAdmin ||
    access.leads.includes(ministryId) ||
    hasGrant(access.grants, "schedules", "edit", ministryId)
  );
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
  extra: { coordinatorId?: string | null; proposed?: boolean } = {},
): boolean {
  return access.editsWorship || canEditEvent(access, organizerId, fixed, extra);
}
