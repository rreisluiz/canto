import type { VisibilityLevel } from "./types";

/** Who is looking at an event; null is a visitor without login. */
export type Viewer = {
  personId: string;
  isAdmin: boolean;
  /** Leads any ministry or group (`is_leader()`). */
  isLeader: boolean;
  /** Ministries and groups I'm in (`ministry_members`). */
  memberOf: readonly string[];
  /** Ministries of the positions I can fill (`person_positions`). */
  servesIn: readonly string[];
};

/** What the rule needs from an event. */
export type EventAudience = {
  visibility: VisibilityLevel;
  /** The ministry of a "Ministério" event; null at the other levels. */
  ministryId: string | null;
  organizerId: string | null;
  /** People with an assignment on the event (any answer). */
  assignedIds: readonly string[];
  guestIds: readonly string[];
};

/**
 * Whether someone sees an event's details, the same rule as RLS
 * (`event_visible`), for the UI to explain things; the real filter is RLS.
 * Público: everyone. Membros: anyone logged in. Liderança (`team`) and
 * Ministério: admin, the organizer, the people assigned and the guests, plus
 * every leader (Liderança) or that ministry's members, by membership or by a
 * position (Ministério). Being a leader of another ministry is not enough.
 */
export function canSeeEvent(viewer: Viewer | null, event: EventAudience): boolean {
  if (event.visibility === "public") return true;
  if (viewer === null) return false;
  if (event.visibility === "members") return true;

  const me = viewer.personId;
  if (
    viewer.isAdmin ||
    event.organizerId === me ||
    event.assignedIds.includes(me) ||
    event.guestIds.includes(me)
  ) {
    return true;
  }
  if (event.visibility === "team") return viewer.isLeader;
  return (
    event.ministryId !== null &&
    (viewer.memberOf.includes(event.ministryId) || viewer.servesIn.includes(event.ministryId))
  );
}

/**
 * Whether someone sees an event's program, the same rule as RLS
 * (`can_view_program`): once published, whoever sees the event; while it is
 * a rascunho, only admin, leaders and the people assigned to it (any answer).
 * The others see "Programação em preparação".
 */
export function canViewProgram(viewer: {
  published: boolean;
  isAdmin: boolean;
  isLeader: boolean;
  isAssigned: boolean;
}): boolean {
  return viewer.published || viewer.isAdmin || viewer.isLeader || viewer.isAssigned;
}
