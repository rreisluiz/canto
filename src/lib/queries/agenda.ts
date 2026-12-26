import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { parseSystemChange, sortAnnouncements, type Announcement } from "@/lib/domain/announcements";
import type { AgendaSlot } from "@/lib/domain/agenda";
import type { AttachmentView } from "@/lib/domain/attachments";
import { weekRange, weekStartOf } from "@/lib/domain/calendar";
import { eventHighlights, type EventHighlights } from "@/lib/domain/highlights";
import { addLocalDays, localDayKey, startOfLocalDay } from "@/lib/domain/time";
import type { EventStatus } from "@/lib/domain/types";
import { displayOf } from "@/lib/queries/announcements";
import { PUBLIC_AGENDA_TAG } from "@/lib/queries/tags";
import { createPublicClient } from "@/lib/supabase/public";

/** A public event as a visitor sees it (`public_events`): no people but the Mensagem line. */
export type PublicEvent = {
  id: string;
  title: string;
  startsAt: Date;
  endsAt: Date;
  locationId: string | null;
  locationName: string | null;
  status: EventStatus;
  cancelReason: string | null;
  isWorship: boolean;
  /** The program is published, or there is none: its page shows it. */
  published: boolean;
  highlights: EventHighlights;
};

/** A public aviso on the agenda: no author (names are never public). */
export type PublicAnnouncement = { id: string; title: string; html: string; pinned: boolean };

type EventRow = {
  id: string;
  title: string;
  starts_at: string;
  ends_at: string;
  location_id: string | null;
  location_name: string | null;
  status: EventStatus;
  cancel_reason: string | null;
  is_worship: boolean;
  published: boolean;
  preachers: string[];
  message_theme: string | null;
  worship_group: string | null;
  worship_format: string | null;
  /** Missing on a database without the 2026-12-26 migrations. */
  passage?: string | null;
  sermon_summary?: string | null;
  sermon_series?: string | null;
};

function toPublicEvent(row: EventRow): PublicEvent {
  return {
    id: row.id,
    title: row.title,
    startsAt: new Date(row.starts_at),
    endsAt: new Date(row.ends_at),
    locationId: row.location_id,
    locationName: row.location_name,
    status: row.status,
    cancelReason: row.cancel_reason,
    isWorship: row.is_worship,
    published: row.published,
    // Visitors get names as text only: the ids here just keep them apart.
    highlights: eventHighlights(
      {
        messageTheme: row.message_theme,
        worshipGroup: row.worship_group,
        worshipFormat: row.worship_format,
        passage: row.passage,
        summary: row.sermon_summary,
        series: row.sermon_series,
      },
      row.preachers.map((name, i) => ({ personId: `preacher-${i}`, personName: name, status: "confirmed" })),
    ),
  };
}

// "These pages don't read the session, so they may be cached" (SPEC-5,
// Step 5.7): the same answer for every visitor for 5 minutes.
const FIVE_MINUTES = { stale: 300, revalidate: 300, expire: 3600 };

/**
 * The public agenda's data for 8 whole weeks (this one from 00:00 today,
 * then 7 more, Sunday to Saturday, so no week is cut in half): public
 * events, "Reservado" slots of the others (time and place), and the live
 * public avisos (pinned first). Cached for everyone for 5 minutes; read with
 * no session.
 */
export async function loadPublicAgenda(): Promise<{
  from: Date;
  to: Date;
  events: PublicEvent[];
  slots: AgendaSlot[];
  announcements: PublicAnnouncement[];
}> {
  "use cache";
  cacheLife(FIVE_MINUTES);
  cacheTag(PUBLIC_AGENDA_TAG);
  const supabase = createPublicClient();
  const now = new Date();
  const from = startOfLocalDay(now);
  const { to } = weekRange(addLocalDays(weekStartOf(localDayKey(now)), 7 * 7));
  const range = { from_at: from.toISOString(), to_at: to.toISOString() };
  const [events, slots, avisos] = await Promise.all([
    supabase.rpc("public_events", range),
    supabase.rpc("public_slots", range),
    // RLS gives a visitor the live Público avisos only.
    supabase
      .from("announcements")
      .select("id, title, body, source, system_kind, change, publish_at, expires_at, hidden_at, pinned")
      .eq("audience", "public")
      .order("publish_at", { ascending: false })
      .limit(20),
  ]);
  for (const result of [events, slots, avisos]) {
    if (result.error) throw new Error(`Public agenda: ${result.error.message}`);
  }

  const announcements: Announcement[] = (avisos.data ?? []).map((row) => ({
    id: row.id,
    title: row.title,
    body: row.body,
    audience: "public",
    source: row.source,
    systemKind: row.system_kind,
    change: row.source === "system" ? parseSystemChange(row.change) : null,
    eventId: null,
    publishAt: new Date(row.publish_at),
    expiresAt: row.expires_at ? new Date(row.expires_at) : null,
    pinned: row.pinned,
    hiddenAt: row.hidden_at ? new Date(row.hidden_at) : null,
    createdBy: null,
    targets: [],
  }));
  return {
    from,
    to,
    events: (events.data ?? []).map(toPublicEvent),
    slots: (slots.data ?? []).map((slot) => ({
      startsAt: new Date(slot.starts_at),
      endsAt: new Date(slot.ends_at),
      locationId: slot.location_id,
      locationName: slot.location_name,
    })),
    announcements: sortAnnouncements(announcements, null).map((a) => ({
      id: a.id,
      ...displayOf(a),
      pinned: a.pinned,
    })),
  };
}

/** A public program item: time, title, songs with the day's key. Never people. */
export type PublicItem = {
  id: string;
  title: string;
  startsAt: Date;
  endsAt: Date;
  songs: { title: string; key: string | null }[];
  /** Its Público files (and its songs' this day). */
  files: AttachmentView[];
};

/**
 * One public event and its public program (published only), or null for
 * anything that isn't public. Cached for everyone for 5 minutes.
 */
export async function loadPublicEvent(
  id: string,
): Promise<{ event: PublicEvent; items: PublicItem[]; files: AttachmentView[] } | null> {
  "use cache";
  cacheLife(FIVE_MINUTES);
  cacheTag(PUBLIC_AGENDA_TAG);
  const supabase = createPublicClient();
  const [event, program, attachments] = await Promise.all([
    supabase.rpc("public_event", { e: id }),
    supabase.rpc("public_program", { e: id }),
    supabase.rpc("public_attachments", { e: id }),
  ]);
  if (event.error) throw new Error(`Public event: ${event.error.message}`);
  if (program.error) throw new Error(`Public program: ${program.error.message}`);
  if (attachments.error) throw new Error(`Public files: ${attachments.error.message}`);
  const row = event.data?.[0];
  if (!row) return null;
  // Opened through /anexos/[id], which a visitor may use for Público files.
  const files = (attachments.data ?? []).map((file) => ({
    itemId: file.program_item_id,
    view: {
      id: file.id,
      kind: file.kind,
      label: file.label,
      url: null,
      mimeType: file.mime_type,
      sizeBytes: null,
      visibility: "public" as const,
      createdBy: null,
    },
  }));
  return {
    files: files.filter((file) => !file.itemId).map((file) => file.view),
    event: toPublicEvent(row),
    items: (program.data ?? []).map((item) => ({
      id: item.id,
      title: item.title,
      startsAt: new Date(item.starts_at),
      endsAt: new Date(item.ends_at),
      files: files.filter((file) => file.itemId === item.id).map((file) => file.view),
      songs: Array.isArray(item.songs)
        ? item.songs.flatMap((song) =>
            song && typeof song === "object" && "title" in song && typeof song.title === "string"
              ? [{ title: song.title, key: "key" in song && typeof song.key === "string" ? song.key : null }]
              : [],
          )
        : [],
    })),
  };
}
