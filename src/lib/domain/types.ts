// Plain domain types. The rules in src/lib/domain depend on these, not on
// table shapes, so a schema change does not ripple into the rules.

/**
 * Global role of a person with a login (DB enum `app_role`): Administrador
 * (the app's technician), Direção (runs the community side), Secretaria
 * (registers people, edits contacts) or Membro.
 */
export type AppRole = "admin" | "director" | "secretary" | "member";

/** Answer state of an assignment (DB enum `assignment_status`). */
export type AssignmentStatus = "pending" | "confirmed" | "declined";

/** Whether an event still happens (DB enum `event_status`). */
export type EventStatus = "scheduled" | "cancelled";

/**
 * Who sees an event, program item or attachment (DB enum `visibility_level`).
 * "ministry" is for events only (a CHECK refuses it on items).
 */
export type VisibilityLevel = "public" | "members" | "team" | "ministry";

/** One of my assignments, by event (the calendar card's "Você:" line). */
export type MyAssignment = { eventId: string; status: AssignmentStatus };

/** What the time rules need from a program item. Times are UTC instants. */
export type ProgramItemTimes = {
  /** Order inside the program. */
  position: number;
  startsAt: Date;
  /** Explicit end; null = until the next item starts. */
  endsAt: Date | null;
};

/** A program item after `itemEndTimes`: its end is always known. */
export type TimedProgramItem = ProgramItemTimes & { effectiveEndsAt: Date };

/** Where an item stands on the event's day: ended, running ("Agora"), next ("A seguir"). */
export type ItemMoment = "past" | "now" | "next";

/** A link of a library song (cifra, YouTube, Spotify, Drive…). */
export type SongLink = { label: string; url: string };

/** A ministry or group as lists show it: short name, sort order. */
export type MinistryRef = { id: string; name: string; sortOrder: number };

/** A ministry with its own management area (DB enum `ministry_area`): Louvor, Mídia. */
export type MinistryArea = "worship" | "media";

/** One of my ministries or groups (`ministry_members`), and whether I lead it. */
export type MyMembership = { ministry: MinistryRef; isLeader: boolean };

/** A position I can fill (`person_positions`), with its ministry. */
export type MyPosition = { name: string; sortOrder: number; ministry: MinistryRef };

/** What the team list ("Equipe escalada") needs from an assignment. */
export type TeamAssignment = {
  personId: string;
  personName: string;
  /** Their photo (`people.photo_path`); null or missing = initials. */
  personPhoto?: string | null;
  status: AssignmentStatus;
  position: { name: string; sortOrder: number };
  ministry: { id: string; name: string; sortOrder: number };
};

/**
 * A day without a time, in São Paulo, e.g. "2026-10-31": the format of
 * `localDayKey` and of Postgres `date` columns, so days compare as strings.
 */
export type LocalDate = string;

/** How an event repeats when created: Não repete, Semanal, Quinzenal, Mensal. */
export type RecurrenceRule = "none" | "weekly" | "biweekly" | "monthly_nth_weekday";

/** Which events of a series an edit reaches: "Só este evento" / "Este e os seguintes". */
export type EditScope = "this" | "following";

/** One item of a program template (`program_template_items`). */
export type TemplateItem = {
  /** Order inside the program. */
  position: number;
  /** Minutes from the event start. */
  offsetMinutes: number;
  /** Null = until the next item starts. */
  durationMinutes: number | null;
  title: string;
  typeId: string | null;
  visibility: VisibilityLevel;
  description: string | null;
  neededPositionId: string | null;
  needsSong: boolean;
  /** "Hora fixa": it doesn't move when the others do. */
  fixedTime?: boolean;
};

/** A program item made from a template item, ready to insert into `program_items`. */
export type NewProgramItem = {
  position: number;
  startsAt: Date;
  endsAt: Date | null;
  title: string;
  typeId: string | null;
  visibility: VisibilityLevel;
  description: string | null;
  neededPositionId: string | null;
  needsSong: boolean;
  fixedTime?: boolean;
};

/** Where and when someone serves: the overload rule's view of an assignment. */
export type BusyAssignment = {
  personId: string;
  eventId: string;
  positionId: string;
  status: AssignmentStatus;
  eventStatus: EventStatus;
  /** When the person is busy: the item's times, or the whole event for an event-wide assignment. */
  startsAt: Date;
  endsAt: Date;
};

/** A time of day in São Paulo, 24h, e.g. "09:30" (the format of `<input type="time">`). */
export type LocalTime = string;

/** When and where an event happens, as the `event_slots` view gives it ("Reservado"). */
export type Slot = { id: string; startsAt: Date; endsAt: Date; locationId: string | null };

/** Days a person can't serve ("Marcar indisponibilidade"), both days included. */
export type Unavailability = { personId: string; startsOn: LocalDate; endsOn: LocalDate };

/** Who an aviso is for (DB enum `audience`): Público, Membros, Direcionado. */
export type Audience = "public" | "members" | "targeted";

/** What made an automatic aviso (DB enum `system_kind`). */
export type SystemKind =
  | "cancelled"
  | "reactivated"
  | "rescheduled"
  | "moved"
  | "deleted"
  /** An event over a period I restricted (Slice 9), only for who restricted. */
  | "over_restriction"
  /** Someone freed a space I had booked (Slice 9), only for who booked. */
  | "space_freed";
