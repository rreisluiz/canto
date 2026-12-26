import { z } from "zod";
import { t } from "@/i18n/pt-BR";
import {
  formatDateLong,
  formatDayMonth,
  formatShortDate,
  formatTime,
  localDayKey,
  weekdayName,
} from "./time";
import type { Audience, SystemKind, VisibilityLevel } from "./types";

// Avisos (Slice 5): who sees each one, their order, the unread dot, and
// the text of the automatic ones.

/** Who a Direcionado aviso is for: a ministry or group, an event's team, or a person. */
export type AnnouncementTarget =
  | { kind: "ministry"; id: string }
  | { kind: "event"; id: string }
  | { kind: "person"; id: string };

/** The old and new values an automatic aviso keeps (`announcements.change`). */
export type SystemChange = {
  title: string;
  isWorship: boolean;
  /** A fixed Saturday celebration ("Sem celebração neste sábado"). */
  fixed: boolean;
  startsAt: Date;
  endsAt: Date;
  location: string | null;
  oldStartsAt: Date;
  oldEndsAt: Date;
  oldLocation: string | null;
  reason: string | null;
  /** Who did it, on the avisos for one person (`over_restriction`, `space_freed`). */
  by: string | null;
};

/** An aviso as the rules need it. */
export type Announcement = {
  id: string;
  title: string;
  body: string;
  audience: Audience;
  source: "manual" | "system";
  systemKind: SystemKind | null;
  change: SystemChange | null;
  eventId: string | null;
  publishAt: Date;
  /** Null: until someone hides or deletes it. */
  expiresAt: Date | null;
  pinned: boolean;
  hiddenAt: Date | null;
  /** The poster; null for an automatic aviso. */
  createdBy: string | null;
  targets: readonly AnnouncementTarget[];
};

/** Who reads; null is a visitor without login. */
export type AnnouncementViewer = {
  personId: string;
  /** Ministries and groups I belong to (a membership or a position, like `belongs_to_ministry`). */
  ministryIds: readonly string[];
  /** Events where I have an escala (any answer) or am a guest. */
  eventIds: readonly string[];
} | null;

/** Published, not hidden, not expired at `now`. */
export function isLive(
  announcement: Pick<Announcement, "publishAt" | "expiresAt" | "hiddenAt">,
  now: Date,
): boolean {
  const { publishAt, expiresAt, hiddenAt } = announcement;
  return hiddenAt === null && publishAt <= now && (expiresAt === null || expiresAt > now);
}

/**
 * A Direcionado aviso that reaches me ("Para você"): it names me, a
 * ministry or group I belong to, or an event where I serve or am a guest
 * (the team is read now, so an escala made after the aviso counts).
 */
export function isForMe(
  viewer: AnnouncementViewer,
  announcement: Pick<Announcement, "audience" | "targets">,
): boolean {
  if (viewer === null || announcement.audience !== "targeted") return false;
  return announcement.targets.some((target) => {
    switch (target.kind) {
      case "person":
        return target.id === viewer.personId;
      case "ministry":
        return viewer.ministryIds.includes(target.id);
      case "event":
        return viewer.eventIds.includes(target.id);
    }
  });
}

/**
 * Whether someone sees an aviso where avisos are read (/avisos, Início, the
 * public agenda): the SQL rule `announcement_visible` without the posters'
 * "see everything" (that is for the editor). Live, and Público for anyone,
 * Membros for anyone logged in, Direcionado when it reaches me.
 */
export function announcementVisibleTo(
  viewer: AnnouncementViewer,
  announcement: Announcement,
  now: Date,
): boolean {
  if (!isLive(announcement, now)) return false;
  switch (announcement.audience) {
    case "public":
      return true;
    case "members":
      return viewer !== null;
    case "targeted":
      return isForMe(viewer, announcement);
  }
}

/** Avisos in reading order: pinned first, then "Para você", then the newest. */
export function sortAnnouncements<A extends Announcement>(
  list: readonly A[],
  viewer: AnnouncementViewer,
): A[] {
  const rank = (a: A) => (a.pinned ? 0 : isForMe(viewer, a) ? 1 : 2);
  return [...list].sort(
    (a, b) => rank(a) - rank(b) || b.publishAt.getTime() - a.publishAt.getTime(),
  );
}

/**
 * The unread dot: avisos published after I last opened Avisos (`seenAt`;
 * null = never, so all of them), leaving out my own.
 */
export function unreadCount(
  list: readonly Pick<Announcement, "publishAt" | "createdBy">[],
  seenAt: Date | null,
  meId: string,
): number {
  return list.filter((a) => a.createdBy !== meId && (seenAt === null || a.publishAt > seenAt))
    .length;
}

/** Whether an aviso is new to me (the brass dot on its card). */
export function isUnread(
  announcement: Pick<Announcement, "publishAt" | "createdBy">,
  seenAt: Date | null,
  meId: string,
): boolean {
  return unreadCount([announcement], seenAt, meId) === 1;
}

/** Whole days from one São Paulo date to another ("2026-10-24" → "2026-10-26" is 2). */
const daysFrom = (a: string, b: string) => {
  const utc = (day: string) => Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10));
  return Math.round((utc(b) - utc(a)) / (24 * 60 * 60 * 1000));
};

/** When an aviso was published, as its card says it: "hoje", "ontem", "há 3 dias" (up to 6), else "12 out". */
export function publishedAgo(publishAt: Date, now: Date): string {
  const { relative } = t.announcements;
  const days = daysFrom(localDayKey(publishAt), localDayKey(now));
  if (days <= 0) return relative.today;
  if (days === 1) return relative.yesterday;
  if (days <= 6) return relative.daysAgo(days);
  return formatShortDate(publishAt, now);
}

/** An aviso linked to an event expires when the event ends; one without, never (until hidden). */
export function defaultExpiry(event: { endsAt: Date } | null): Date | null {
  return event?.endsAt ?? null;
}

const changeJson = z.object({
  title: z.string(),
  is_worship: z.boolean().catch(false),
  fixed: z.boolean().catch(false),
  starts_at: z.string(),
  ends_at: z.string(),
  location: z.string().nullable().catch(null),
  // Not in "space_freed", which has no before and after.
  old_starts_at: z.string().optional(),
  old_ends_at: z.string().optional(),
  old_location: z.string().nullable().catch(null),
  reason: z.string().nullable().catch(null),
  by: z.string().nullable().catch(null),
});

/** The `change` column of an automatic aviso, or null when it isn't one. */
export function parseSystemChange(json: unknown): SystemChange | null {
  const parsed = changeJson.safeParse(json);
  if (!parsed.success) return null;
  const c = parsed.data;
  return {
    title: c.title,
    isWorship: c.is_worship,
    fixed: c.fixed,
    startsAt: new Date(c.starts_at),
    endsAt: new Date(c.ends_at),
    location: c.location,
    oldStartsAt: new Date(c.old_starts_at ?? c.starts_at),
    oldEndsAt: new Date(c.old_ends_at ?? c.ends_at),
    oldLocation: c.old_location,
    reason: c.reason?.trim() || null,
    by: c.by,
  };
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "sábado, 31 de outubro, 14:30" */
const when = (at: Date) => `${formatDateLong(at)}, ${formatTime(at)}`;

/** Sentences joined: "Sábado, 31 de outubro, 14:30 · Sala 2. Motivo: chuva forte." */
const sentences = (...parts: (string | null | false)[]) =>
  parts
    .filter((part): part is string => Boolean(part))
    .map((part) => capitalize(part.endsWith(".") ? part : `${part}.`))
    .join(" ");

const place = (at: Date, location: string | null) =>
  location ? `${when(at)} · ${location}` : when(at);

/**
 * The pt-BR title and body of an automatic aviso, from its kind and the
 * event's old and new values, e.g. "Cancelado: Ensaio do louvor" /
 * "Sábado, 31 de outubro, 14:30 · Salão principal. Motivo: chuva forte.";
 * "Celebração de 7 de novembro: sem celebração neste sábado"; "Horário
 * alterado: Reunião de líderes" / "Mudou para quarta, 28 de outubro, 19:30
 * · Sala 2 (antes: quarta, 21 de outubro, 19:30)."; the same day says "de
 * 10:00 para 10:30".
 */
export function systemAnnouncementText(
  kind: SystemKind,
  change: SystemChange,
): { title: string; body: string } {
  const s = t.announcements.system;
  const reason = change.reason && s.reason(change.reason);
  switch (kind) {
    case "cancelled":
      if (change.isWorship && change.fixed) {
        const day = localDayKey(change.startsAt);
        return {
          title: s.noCelebration(formatDayMonth(change.startsAt), weekdayName(day)),
          body: sentences(change.reason),
        };
      }
      return {
        title: s.cancelled(change.title),
        body: sentences(place(change.startsAt, change.location), reason),
      };
    case "reactivated":
      return {
        title: s.reactivated(change.title),
        body: sentences(s.backOn(place(change.startsAt, change.location))),
      };
    case "rescheduled": {
      // Times changed, maybe the place too: then the old place is said as well.
      const moved = change.location !== change.oldLocation;
      const sameDay = localDayKey(change.startsAt) === localDayKey(change.oldStartsAt);
      const at = change.location ? ` · ${change.location}` : "";
      const body = sameDay
        ? `${s.sameDay(formatDateLong(change.startsAt), formatTime(change.oldStartsAt), formatTime(change.startsAt))}${at}${moved && change.oldLocation ? ` (${s.before(change.oldLocation)})` : ""}`
        : `${s.movedTo(place(change.startsAt, change.location))} (${s.before(moved ? place(change.oldStartsAt, change.oldLocation) : when(change.oldStartsAt))})`;
      return { title: s.rescheduled(change.title), body: sentences(body) };
    }
    case "moved":
      return {
        title: s.moved(change.title),
        body: sentences(
          `${change.location ? s.placeNow(change.location) : s.noPlace}${change.oldLocation ? ` (${s.before(change.oldLocation)})` : ""} · ${when(change.startsAt)}`,
        ),
      };
    case "deleted":
      return {
        title: s.deleted(change.title),
        body: sentences(place(change.startsAt, change.location), s.deletedBody),
      };
    case "over_restriction":
      return {
        title: s.overRestriction(change.title),
        body: sentences(place(change.startsAt, change.location), change.by && s.marked(change.by)),
      };
    case "space_freed":
      return {
        title: s.spaceFreed(change.title),
        body: sentences(place(change.startsAt, change.location), change.by && s.freed(change.by)),
      };
  }
}

/** What `systemAudience` needs to know about one change of an event. */
export type EventChange = {
  kind: SystemKind;
  startsAt: Date;
  endsAt: Date;
  oldStartsAt: Date;
  oldEndsAt: Date;
  visibility: VisibilityLevel;
  /** Escalas on the event, any answer. */
  escalas: number;
  guests: number;
  /** The program was published (`program_published_at`). */
  published: boolean;
  /** It has program items at all. */
  hasItems: boolean;
};

/** Who an automatic aviso goes to: an audience, and for Direcionado its targets. */
export type SystemAudience = {
  audience: Audience;
  /** "team": the event's team; "ministry": a Ministério event's ministry; "people": each person with an escala, by name. */
  targets: ("team" | "ministry" | "people")[];
};

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Who hears of a change (the rule of the SQL trigger
 * `write_event_announcement`, SPEC-5): nobody for an event that already
 * ended. Deleted: each person with an escala, by person (none → nobody).
 * Otherwise the team (escalas and guests) always; plus everyone who sees
 * the event when it starts within 7 days (strictly) and its program is
 * published or it has none: Público and Membros events become those
 * audiences, private ones stay Direcionado (the team, and the ministry of a
 * Ministério event). No team and not that → no aviso (an untouched draft
 * celebration stays silent).
 */
export function systemAudience(change: EventChange, now: Date): SystemAudience | null {
  const ended = Math.max(change.endsAt.getTime(), change.oldEndsAt.getTime()) <= now.getTime();
  if (ended) return null;
  if (change.kind === "deleted") {
    return change.escalas > 0 ? { audience: "targeted", targets: ["people"] } : null;
  }
  const hasTeam = change.escalas + change.guests > 0;
  const soon =
    Math.min(change.startsAt.getTime(), change.oldStartsAt.getTime()) < now.getTime() + WEEK_MS;
  const broad = soon && (change.published || !change.hasItems);
  if (!hasTeam && !broad) return null;
  if (broad && change.visibility === "public") return { audience: "public", targets: [] };
  if (broad && change.visibility === "members") return { audience: "members", targets: [] };
  return {
    audience: "targeted",
    targets: broad && change.visibility === "ministry" ? ["team", "ministry"] : ["team"],
  };
}

/** Who could be reached, for "Quem vai ver": each ministry's and event's people (with a login). */
export type ReachCounts = {
  /** Members with a login (Membros). */
  members: number;
  /** Ministry or group id → the people in it who have a login. */
  ministries: ReadonlyMap<string, readonly string[]>;
  /** Event id → its team (escalas and guests) with a login. */
  events: ReadonlyMap<string, readonly string[]>;
  /** People with a login. */
  withLogin: ReadonlySet<string>;
};

/**
 * "Quem vai ver: cerca de 12 pessoas": Público reaches anyone; Membros the
 * members with a login; Direcionado the people of its targets with a login,
 * each counted once (a person in Louvor and on the event's team is one).
 * "Cerca de": an event's team can still grow.
 */
export function estimateReach(
  audience: Audience,
  targets: readonly AnnouncementTarget[],
  counts: ReachCounts,
): string {
  const { reach } = t.announcements;
  if (audience === "public") return reach.anyone;
  if (audience === "members") return reach.people(counts.members);
  const people = new Set<string>();
  for (const target of targets) {
    const ids =
      target.kind === "ministry"
        ? (counts.ministries.get(target.id) ?? [])
        : target.kind === "event"
          ? (counts.events.get(target.id) ?? [])
          : counts.withLogin.has(target.id)
            ? [target.id]
            : [];
    for (const id of ids) people.add(id);
  }
  return reach.people(people.size);
}

/** Where an aviso stands in the editor's list. */
export type AnnouncementState = "published" | "scheduled" | "expired" | "hidden";

/** Oculto first (whatever its dates), then Agendado (not yet published), Expirado, else Publicado. */
export function announcementState(
  announcement: Pick<Announcement, "publishAt" | "expiresAt" | "hiddenAt">,
  now: Date,
): AnnouncementState {
  if (announcement.hiddenAt !== null) return "hidden";
  if (announcement.publishAt > now) return "scheduled";
  if (announcement.expiresAt !== null && announcement.expiresAt <= now) return "expired";
  return "published";
}

/** Why the editor can't save an aviso yet. */
export type AnnouncementProblem = "title" | "body" | "targets" | "publishAt" | "expiry";

/**
 * What is wrong with an aviso about to be saved, or null: a title (up to
 * 120 characters), a body up to 2 000, at least one target when it is
 * Direcionado, a publication time (`publishAt` null = the date or time typed
 * isn't valid), and an expiry, when there is one, after it is published.
 */
export function announcementProblem(input: {
  title: string;
  body: string;
  audience: Audience;
  targets: readonly AnnouncementTarget[];
  publishAt: Date | null;
  expiresAt: Date | null;
}): AnnouncementProblem | null {
  const title = input.title.trim();
  if (title === "" || title.length > 120) return "title";
  if (input.body.length > 2000) return "body";
  if (input.audience === "targeted" && input.targets.length === 0) return "targets";
  if (input.publishAt === null) return "publishAt";
  if (input.expiresAt !== null && input.expiresAt <= input.publishAt) return "expiry";
  return null;
}
