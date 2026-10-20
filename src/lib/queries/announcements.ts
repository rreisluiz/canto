import "server-only";
import { cache } from "react";
import {
  announcementVisibleTo,
  isForMe,
  parseSystemChange,
  sortAnnouncements,
  systemAnnouncementText,
  unreadCount,
  type Announcement,
  type AnnouncementTarget,
  type AnnouncementViewer,
} from "@/lib/domain/announcements";
import { weekStartOf } from "@/lib/domain/calendar";
import { renderMarkdownLite } from "@/lib/domain/markdown";
import { formatShortDate, localDayKey } from "@/lib/domain/time";
import { getCurrentUser } from "@/lib/auth";
import type { Database } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** An aviso as its card shows it. */
export type AnnouncementView = Announcement & {
  /** The text to show: an automatic aviso's is written from its change. */
  display: { title: string; html: string };
  /** Direcionado and it reaches me ("Para você"). */
  forMe: boolean;
  author: { id: string; name: string; photoPath: string | null } | null;
  /** The linked event, when I can see it, and where it opens. */
  event: { id: string; title: string; href: string } | null;
  /** Direcionado: whom it is for ("Louvor", "Equipe de Celebração · 31 out", "Victor"). */
  targetLabels: string[];
};

export const ANNOUNCEMENT_COLUMNS =
  "id, title, body, audience, source, system_kind, change, event_id, event_title_snapshot, publish_at, expires_at, pinned, hidden_at, created_by, targets:announcement_targets(ministry_id, event_id, person_id), author:people_public(id, name, photo_path), event:events(id, title, starts_at, category:event_categories(is_worship))" as const;

type Row = {
  id: string;
  title: string;
  body: string;
  audience: Database["public"]["Enums"]["audience"];
  source: Database["public"]["Enums"]["announcement_source"];
  system_kind: Database["public"]["Enums"]["system_kind"] | null;
  change: unknown;
  event_id: string | null;
  event_title_snapshot: string | null;
  publish_at: string;
  expires_at: string | null;
  pinned: boolean;
  hidden_at: string | null;
  created_by: string | null;
  targets: { ministry_id: string | null; event_id: string | null; person_id: string | null }[];
  author: { id: string | null; name: string | null; photo_path: string | null } | null;
  event: {
    id: string;
    title: string;
    starts_at: string;
    category: { is_worship: boolean };
  } | null;
};

/** A row's targets as the domain's union (exactly one id is set). */
function targetsOf(row: Pick<Row, "targets">): AnnouncementTarget[] {
  return row.targets.flatMap((target): AnnouncementTarget[] =>
    target.ministry_id
      ? [{ kind: "ministry", id: target.ministry_id }]
      : target.event_id
        ? [{ kind: "event", id: target.event_id }]
        : target.person_id
          ? [{ kind: "person", id: target.person_id }]
          : [],
  );
}

export function toAnnouncement(row: Row): Announcement {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    audience: row.audience,
    source: row.source,
    systemKind: row.system_kind,
    change: row.source === "system" ? parseSystemChange(row.change) : null,
    eventId: row.event_id,
    publishAt: new Date(row.publish_at),
    expiresAt: row.expires_at ? new Date(row.expires_at) : null,
    pinned: row.pinned,
    hiddenAt: row.hidden_at ? new Date(row.hidden_at) : null,
    createdBy: row.created_by,
    targets: targetsOf(row),
  };
}

/** What a card says: a manual aviso's own text; an automatic one's written from its change. */
export function displayOf(announcement: Announcement): { title: string; html: string } {
  if (announcement.source === "system" && announcement.systemKind && announcement.change) {
    const text = systemAnnouncementText(announcement.systemKind, announcement.change);
    return { title: text.title, html: renderMarkdownLite(text.body) };
  }
  return { title: announcement.title, html: renderMarkdownLite(announcement.body) };
}

/** Where a linked event opens: a celebration's page, else its week in the calendar. */
export function eventLink(event: NonNullable<Row["event"]>): { id: string; title: string; href: string } {
  const startsAt = new Date(event.starts_at);
  return {
    id: event.id,
    title: event.title,
    href: event.category.is_worship
      ? `/celebracoes/${event.id}`
      : `/calendario?vista=semana&semana=${weekStartOf(localDayKey(startsAt))}`,
  };
}

/**
 * The names of a Direcionado aviso's targets: ministries and groups by
 * their short name, events as "Equipe de Celebração · 31 out" (only those I
 * can see; "destinatário removido" for the others), people by name.
 */
export async function targetLabels(
  supabase: Supabase,
  rows: readonly Pick<Row, "targets">[],
  now: Date,
): Promise<(row: Pick<Row, "targets">) => string[]> {
  const all = rows.flatMap((row) => targetsOf(row));
  const idsOf = (kind: AnnouncementTarget["kind"]) => [
    ...new Set(all.filter((target) => target.kind === kind).map((target) => target.id)),
  ];
  const [ministryIds, eventIds, personIds] = [idsOf("ministry"), idsOf("event"), idsOf("person")];
  const none = Promise.resolve({ data: [], error: null });
  const [ministries, events, people] = await Promise.all([
    ministryIds.length ? supabase.from("ministries").select("id, name").in("id", ministryIds) : none,
    eventIds.length
      ? supabase.from("events").select("id, title, starts_at").in("id", eventIds)
      : none,
    personIds.length ? supabase.from("people_public").select("id, name").in("id", personIds) : none,
  ]);
  for (const result of [ministries, events, people]) {
    if (result.error) throw new Error(`Aviso targets: ${result.error.message}`);
  }
  const names = new Map<string, string>([
    ...(ministries.data ?? []).map((m: { id: string; name: string }) => [m.id, m.name] as const),
    ...(events.data ?? []).map(
      (e: { id: string; title: string; starts_at: string }) =>
        [e.id, t.announcements.eventTeam(e.title, formatShortDate(new Date(e.starts_at), now))] as const,
    ),
    ...(people.data ?? []).flatMap((p: { id: string | null; name: string | null }) =>
      p.id && p.name ? [[p.id, p.name] as const] : [],
    ),
  ]);
  return (row) =>
    targetsOf(row).map((target) => names.get(target.id) ?? t.announcements.removedTarget);
}

/**
 * Who I am to the reading rule: the ministries and groups I belong to (a
 * membership or a position) and, among `eventIds`, the events where I have
 * an escala or am a guest.
 */
async function viewerOf(
  supabase: Supabase,
  personId: string,
  eventIds: readonly string[],
): Promise<NonNullable<AnnouncementViewer>> {
  const none = Promise.resolve({ data: [], error: null });
  const [memberships, positions, assigned, guestOf] = await Promise.all([
    supabase.from("ministry_members").select("ministry_id").eq("person_id", personId),
    supabase.from("person_positions").select("position:positions(ministry_id)").eq("person_id", personId),
    eventIds.length
      ? supabase.from("assignments").select("event_id").eq("person_id", personId).in("event_id", eventIds)
      : none,
    eventIds.length
      ? supabase.from("event_guests").select("event_id").eq("person_id", personId).in("event_id", eventIds)
      : none,
  ]);
  for (const result of [memberships, positions, assigned, guestOf]) {
    if (result.error) throw new Error(`Aviso reader: ${result.error.message}`);
  }
  return {
    personId,
    ministryIds: [
      ...new Set([
        ...(memberships.data ?? []).map((m) => m.ministry_id),
        ...(positions.data ?? []).map((p) => p.position.ministry_id),
      ]),
    ],
    eventIds: [
      ...new Set([
        ...(assigned.data ?? []).map((a: { event_id: string }) => a.event_id),
        ...(guestOf.data ?? []).map((g: { event_id: string }) => g.event_id),
      ]),
    ],
  };
}

export type AnnouncementFeed = {
  /** Live avisos I see, in reading order (`sortAnnouncements`). */
  items: AnnouncementView[];
  /** When I last opened Avisos (null = never). */
  seenAt: Date | null;
  /** How many are new to me. */
  unread: number;
};

/**
 * The avisos I read (/avisos, Início, the dot): RLS gives the rows I may
 * read, and the reading rule (`announcementVisibleTo`) keeps the live ones
 * meant for me, so a poster, who may read every aviso, isn't shown the ones
 * for other people. Once per request.
 */
export const loadAnnouncementFeed = cache(async (personId: string): Promise<AnnouncementFeed> => {
  const now = new Date();
  const supabase = await createClient();
  const [result, me] = await Promise.all([
    supabase
      .from("announcements")
      .select(ANNOUNCEMENT_COLUMNS)
      .is("hidden_at", null)
      .lte("publish_at", now.toISOString())
      .or(`expires_at.is.null,expires_at.gt."${now.toISOString()}"`)
      .order("publish_at", { ascending: false })
      .limit(200),
    supabase.from("people").select("announcements_seen_at").eq("id", personId).maybeSingle(),
  ]);
  if (result.error) throw new Error(`Avisos: ${result.error.message}`);
  if (me.error) throw new Error(`Avisos: ${me.error.message}`);
  const rows = result.data as Row[];

  const eventTargets = [
    ...new Set(rows.flatMap((row) => row.targets.flatMap((target) => (target.event_id ? [target.event_id] : [])))),
  ];
  const [viewer, labelsOf] = await Promise.all([
    viewerOf(supabase, personId, eventTargets),
    targetLabels(supabase, rows, now),
  ]);

  const byId = new Map(rows.map((row) => [row.id, row]));
  const visible = rows
    .map(toAnnouncement)
    .filter((announcement) => announcementVisibleTo(viewer, announcement, now));
  const items = sortAnnouncements(visible, viewer).map((announcement): AnnouncementView => {
    const row = byId.get(announcement.id) as Row;
    return {
      ...announcement,
      display: displayOf(announcement),
      forMe: isForMe(viewer, announcement),
      author:
        row.author?.id && row.author.name
          ? { id: row.author.id, name: row.author.name, photoPath: row.author.photo_path }
          : null,
      event: row.event ? eventLink(row.event) : null,
      targetLabels: announcement.audience === "targeted" ? labelsOf(row) : [],
    };
  });
  const seenAt = me.data?.announcements_seen_at ? new Date(me.data.announcements_seen_at) : null;
  return { items, seenAt, unread: unreadCount(items, seenAt, personId) };
});

/** How many avisos are new to the logged-in person (the dot); 0 when signed out. */
export async function loadUnreadCount(): Promise<number> {
  const user = await getCurrentUser();
  if (user.kind !== "person") return 0;
  return (await loadAnnouncementFeed(user.person.id)).unread;
}
