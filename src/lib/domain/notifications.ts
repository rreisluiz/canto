import { z } from "zod";
import { personAccessState } from "./people";
import type { AssignmentStatus, EventStatus } from "./types";

// Emails (Slice 6): who receives what, what the morning digest says, which
// changes can't wait, the leaders' summary and the daily cap. Sending
// lives in src/lib/email; these are the rules.

/** What an email is (DB enum `email_kind`). */
export type EmailKind = "digest" | "reminder" | "urgent" | "announcement" | "leader_summary" | "test";

/** The kinds a person can turn off in Meu perfil › Notificações. */
export type EmailPrefKey = "escalas" | "lembretes" | "urgentes" | "avisos" | "lideranca";
export type EmailPrefs = Record<EmailPrefKey, boolean>;

export const EMAIL_PREF_KEYS: readonly EmailPrefKey[] = [
  "escalas",
  "lembretes",
  "urgentes",
  "avisos",
  "lideranca",
];

/** Everything on: the default for everyone (`people.email_prefs`). */
export const DEFAULT_EMAIL_PREFS: EmailPrefs = {
  escalas: true,
  lembretes: true,
  urgentes: true,
  avisos: true,
  lideranca: true,
};

/** The preference that turns a kind off; the test email can't be turned off. */
export const PREF_OF: Record<EmailKind, EmailPrefKey | null> = {
  digest: "escalas",
  reminder: "lembretes",
  urgent: "urgentes",
  announcement: "avisos",
  leader_summary: "lideranca",
  test: null,
};

/** `people.email_prefs` as stored; a missing or broken key counts as on. */
export function parseEmailPrefs(json: unknown): EmailPrefs {
  const parsed = z.record(z.string(), z.unknown()).safeParse(json);
  const stored = parsed.success ? parsed.data : {};
  return Object.fromEntries(
    EMAIL_PREF_KEYS.map((key) => [key, stored[key] !== false]),
  ) as EmailPrefs;
}

/** Who might get an email. */
export type Recipient = {
  personId: string;
  name: string;
  email: string | null;
  active: boolean;
  hasLogin: boolean;
  /** Null: never signed in (Convidado). */
  lastSignInAt: Date | null;
  prefs: EmailPrefs;
};

/**
 * Whether a person gets an email of this kind: active, with an email, Ativo
 * (signed in at least once: people without login or only invited never
 * agreed to emails), and that kind turned on.
 */
export function canReceive(person: Recipient, kind: EmailKind): boolean {
  if (!person.active || !person.email) return false;
  if (personAccessState(person, person.lastSignInAt) !== "active") return false;
  const pref = PREF_OF[kind];
  return pref === null || person.prefs[pref];
}

/** One escala as an email lists it. */
export type EscalaLine = {
  eventId: string;
  positionId: string;
  title: string;
  startsAt: Date;
  endsAt: Date;
  /** "Louvor · Vocal" */
  positionLabel: string;
};

/** A row of `assignment_log`. */
export type LogEntry = EscalaLine & { action: "added" | "removed"; at: Date };

const keyOf = (line: Pick<EscalaLine, "eventId" | "positionId">) =>
  `${line.eventId}|${line.positionId}`;
const byStart = (a: EscalaLine, b: EscalaLine) => a.startsAt.getTime() - b.startsAt.getTime();

/**
 * What really changed between two digests, per event and position: the log
 * since the last digest, and the escalas that exist now (`current`, keys
 * "event|position"). Added then removed (or removed then added again) says
 * nothing; only "not there before, there now" is new and "there before,
 * gone now" is removed. In time order.
 */
export function netChanges(
  log: readonly LogEntry[],
  current: ReadonlySet<string>,
): { added: EscalaLine[]; removed: EscalaLine[] } {
  const added: EscalaLine[] = [];
  const removed: EscalaLine[] = [];
  for (const entries of Map.groupBy(log, keyOf).values()) {
    const sorted = [...entries].sort((a, b) => a.at.getTime() - b.at.getTime());
    const before = sorted[0].action === "removed";
    const now = current.has(keyOf(sorted[0]));
    const last = sorted[sorted.length - 1];
    const line: EscalaLine = {
      eventId: last.eventId,
      positionId: last.positionId,
      title: last.title,
      startsAt: last.startsAt,
      endsAt: last.endsAt,
      positionLabel: last.positionLabel,
    };
    if (!before && now) added.push(line);
    if (before && !now) removed.push(line);
  }
  return { added: added.sort(byStart), removed: removed.sort(byStart) };
}

/** The morning email's content. */
export type Digest = { added: EscalaLine[]; removed: EscalaLine[]; tomorrow: EscalaLine[] };

/**
 * The morning digest for one person, or null when there is nothing to say:
 * new and removed escalas of events that haven't ended (when Escalas is on)
 * and "Amanhã você serve" (when Lembretes is on).
 */
export function digestFor(
  added: readonly EscalaLine[],
  removed: readonly EscalaLine[],
  tomorrow: readonly EscalaLine[],
  prefs: EmailPrefs,
  now: Date,
): Digest | null {
  const ahead = (line: EscalaLine) => line.endsAt > now;
  const digest: Digest = {
    added: prefs.escalas ? added.filter(ahead) : [],
    removed: prefs.escalas ? removed.filter(ahead) : [],
    tomorrow: prefs.lembretes ? [...tomorrow].sort(byStart) : [],
  };
  const empty = digest.added.length + digest.removed.length + digest.tomorrow.length === 0;
  return empty ? null : digest;
}

/** A digest with escalas added or removed is "digest"; only tomorrow's is "reminder". */
export function digestKind(digest: Digest): "digest" | "reminder" {
  return digest.added.length + digest.removed.length > 0 ? "digest" : "reminder";
}

const HOUR_MS = 60 * 60 * 1000;

/** How far ahead a change can't wait for tomorrow's digest. */
export const URGENT_HOURS = 72;

/**
 * Whether a change of an event is emailed at once to someone: they serve
 * in it (an escala not declined), and it starts within the next 72 hours
 * (before or after the change) and hasn't ended.
 */
export function urgentFor(
  change: { startsAt: Date; endsAt: Date; oldStartsAt: Date; oldEndsAt: Date },
  statuses: readonly AssignmentStatus[],
  now: Date,
): boolean {
  if (!statuses.some((status) => status !== "declined")) return false;
  const start = Math.min(change.startsAt.getTime(), change.oldStartsAt.getTime());
  const end = Math.max(change.endsAt.getTime(), change.oldEndsAt.getTime());
  return start <= now.getTime() + URGENT_HOURS * HOUR_MS && end > now.getTime();
}

/** What a ministry still misses on a celebration ("Falta para sábado · Louvor"). */
export type LeaderSummary = {
  /** Items that need one of the ministry's positions and have nobody. */
  open: string[];
  /** People of the ministry's positions who haven't answered. */
  pending: string[];
  /** People who declined one of the ministry's positions. */
  declined: string[];
};

/**
 * The leaders' summary for one ministry and one celebration, or null when
 * nothing is missing, the event is cancelled, or it is a draft nobody has
 * touched (`touched`: items, songs or escalas changed). Names once each, by
 * name; open items in program order.
 */
export function leaderSummaryFor(
  ministryPositionIds: ReadonlySet<string>,
  event: { status: EventStatus; published: boolean; touched: boolean },
  items: readonly { id: string; position: number; title: string; neededPositionId: string | null }[],
  assignments: readonly {
    itemId: string | null;
    positionId: string;
    personName: string;
    status: AssignmentStatus;
  }[],
): LeaderSummary | null {
  if (event.status === "cancelled") return null;
  if (!event.published && !event.touched) return null;
  const mine = assignments.filter((a) => ministryPositionIds.has(a.positionId));
  const filled = (itemId: string, positionId: string) =>
    mine.some(
      (a) =>
        a.positionId === positionId &&
        a.status !== "declined" &&
        (a.itemId === null || a.itemId === itemId),
    );
  const names = (status: AssignmentStatus) =>
    [...new Set(mine.filter((a) => a.status === status).map((a) => a.personName))].sort((a, b) =>
      a.localeCompare(b, "pt-BR"),
    );
  const summary: LeaderSummary = {
    open: [...items]
      .sort((a, b) => a.position - b.position)
      .filter(
        (item) =>
          item.neededPositionId !== null &&
          ministryPositionIds.has(item.neededPositionId) &&
          !filled(item.id, item.neededPositionId),
      )
      .map((item) => item.title),
    pending: names("pending"),
    declined: names("declined"),
  };
  const empty = summary.open.length + summary.pending.length + summary.declined.length === 0;
  return empty ? null : summary;
}

/** Gmail sends about 500 a day, login codes included: the app stops at 400. */
export const DAILY_EMAIL_CAP = 400;

/** How many more emails may go out today. */
export function dailyBudget(sentToday: number, cap = DAILY_EMAIL_CAP): number {
  return Math.max(0, cap - sentToday);
}

/** The outbox's `dedupe_key`s: enqueueing the same email twice does nothing. */
export const dedupeKey = {
  digest: (personId: string, day: string) => `digest:${personId}:${day}`,
  summary: (leaderId: string, ministryId: string, eventId: string) =>
    `summary:${leaderId}:${ministryId}:${eventId}`,
  /** Per minute: two changes of one event in the same minute are one email. */
  urgent: (personId: string, eventId: string, kind: string, at: Date) =>
    `urgent:${personId}:${eventId}:${kind}:${at.toISOString().slice(0, 16)}`,
  announcement: (personId: string, announcementId: string) =>
    `aviso:${announcementId}:${personId}`,
  test: (personId: string, at: Date) => `test:${personId}:${at.toISOString()}`,
};
