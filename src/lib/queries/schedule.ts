import "server-only";
import type { EventHighlights } from "@/lib/domain/highlights";
import { itemEndTimes } from "@/lib/domain/program";
import type { GridAssignment, GridEvent, GridPosition, MinistryServes } from "@/lib/domain/schedule";
import { atLocalDateTime, localDayKey } from "@/lib/domain/time";
import { positionLabel } from "@/lib/domain/whatsapp";
import type { MinistryArea, VisibilityLevel } from "@/lib/domain/types";
import { parseSongLinks, songOfTheDay } from "@/lib/domain/songs";
import type { AssignOptions, EditorSong } from "@/lib/queries/programacao";
import { HIGHLIGHT_COLUMNS, highlightsOf } from "@/lib/queries/highlights";
import { ATTACHMENT_COLUMNS, toAttachmentViews } from "@/lib/queries/attachments";
import { createClient } from "@/lib/supabase/server";

/** A column of a schedule grid, with what the pages add around it. */
export type ScheduleEvent = GridEvent & {
  /** Made from the fixed Saturday schedule. */
  fixed: boolean;
  /** Preacher, theme, group: the "Contexto do dia" over each column. */
  highlights: EventHighlights;
  /** Who sees it (Mídia covers public events even before anyone serves there). */
  visibility: VisibilityLevel;
};

/** A ministry with positions, as the grids group their rows. */
export type ScheduleMinistry = {
  id: string;
  name: string;
  fullName: string | null;
  area: MinistryArea | null;
  positions: GridPosition[];
};

export type ScheduleData = {
  events: ScheduleEvent[];
  /** Every ministry with positions, in order (groups are never in escalas). */
  ministries: ScheduleMinistry[];
  /** Every assignment of those events, of any ministry. */
  assignments: (GridAssignment & { ministryId: string })[];
  /** What "Escalar" needs for any of those days (leaders and admin). */
  options: AssignOptions;
  /** The positions of who preaches (`positions.is_sermon`). */
  sermonPositionIds: ReadonlySet<string>;
};

/** A ministry's "Serve em", as the domain reads it. */
export function servesOf(row: {
  serves: "every_celebration" | "categories" | "one_event" | "none";
  serves_event_id: string | null;
  categories: { category_id: string }[];
}): MinistryServes {
  if (row.serves === "categories")
    return { kind: "categories", categoryIds: row.categories.map((c) => c.category_id) };
  if (row.serves === "one_event") return { kind: "one_event", eventId: row.serves_event_id };
  return { kind: row.serves };
}

/** The first instant of a São Paulo month ("2026-10") and of the next one. */
export function monthRange(month: string): { from: Date; to: Date } {
  const [year, m] = month.split("-").map(Number);
  const next = m === 12 ? `${year + 1}-01` : `${year}-${String(m + 1).padStart(2, "0")}`;
  return {
    from: atLocalDateTime(`${month}-01`, "00:00") ?? new Date(Number.NaN),
    to: atLocalDateTime(`${next}-01`, "00:00") ?? new Date(Number.NaN),
  };
}

/**
 * The events between `from` and `to` that the grids show, with their
 * program items (when each really ends, which position it needs, how many
 * songs), every assignment (names and photos), every ministry's positions,
 * and Escalar's data for those days: active people, who fills each
 * position, everyone's assignments on those days (`assignments_on_day`,
 * also on events I can't see) and unavailability. `keep` picks the columns
 * from the events I can see (RLS), e.g. the celebrations; it gets the
 * ministries too, for filters by ministry.
 */
export async function loadSchedule(
  from: Date,
  to: Date,
  keep: (
    event: ScheduleEvent & { isWorship: boolean },
    assignments: readonly { positionId: string }[],
    ministries: readonly ScheduleMinistry[],
  ) => boolean,
): Promise<ScheduleData> {
  const supabase = await createClient();
  const [eventsResult, ministriesResult, people, fillers] = await Promise.all([
    supabase
      .from("events")
      .select(
        `id, title, starts_at, ends_at, status, cancel_reason, visibility, category_id, fixed_schedule_id, program_published_at, ${HIGHLIGHT_COLUMNS}, category:event_categories(is_worship), items:program_items(id, position, title, starts_at, ends_at, needed_position_id, needs_song, songs:program_item_songs(id)), assignments(id, program_item_id, position_id, person_id, status, person:people_public(name, photo_path))` as const,
      )
      .is("proposed_at", null)
      .gte("starts_at", from.toISOString())
      .lt("starts_at", to.toISOString())
      .order("starts_at"),
    supabase
      .from("ministries")
      .select("id, name, full_name, area, sort_order, serves, serves_event_id, categories:ministry_categories(category_id), positions(id, name, sort_order, slots, is_sermon, archived_at)")
      .is("archived_at", null)
      .order("sort_order")
      .order("name"),
    supabase
      .from("people")
      .select("id, name, user_id, photo_path")
      .eq("active", true)
      .order("name"),
    supabase.from("person_positions").select("person_id, position_id"),
  ]);
  for (const result of [eventsResult, ministriesResult, people, fillers]) {
    if (result.error) throw new Error(`Schedule: ${result.error.message}`);
  }

  const ministries: ScheduleMinistry[] = (ministriesResult.data ?? [])
    .filter((m) => m.positions.length > 0)
    .map((m) => ({
      id: m.id,
      name: m.name,
      fullName: m.full_name,
      area: m.area,
      positions: m.positions
        .filter((p) => p.archived_at === null)
        .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name, "pt-BR"))
        .map((p) => ({
          id: p.id,
          name: p.name,
          ministryId: m.id,
          ministryName: m.name,
          slots: p.slots,
          serves: servesOf(m),
        })),
    }));
  const positionById = new Map(
    ministries.flatMap((m) => m.positions.map((p, i) => [p.id, { ...p, order: i }] as const)),
  );

  const rows = (eventsResult.data ?? []).map((row) => {
    const endsAt = new Date(row.ends_at);
    const ends = new Map(
      itemEndTimes(
        row.items.map((item) => ({
          id: item.id,
          position: item.position,
          startsAt: new Date(item.starts_at),
          endsAt: item.ends_at ? new Date(item.ends_at) : null,
        })),
        endsAt,
      ).map((item) => [item.id, item.effectiveEndsAt] as const),
    );
    const event: ScheduleEvent & { isWorship: boolean } = {
      id: row.id,
      title: row.title,
      startsAt: new Date(row.starts_at),
      endsAt,
      status: row.status,
      cancelReason: row.cancel_reason,
      isWorship: row.category.is_worship,
      publishedAt: row.program_published_at ? new Date(row.program_published_at) : null,
      fixed: row.fixed_schedule_id !== null,
      categoryId: row.category_id,
      highlights: highlightsOf(row),
      visibility: row.visibility,
      items: row.items.map((item) => ({
        id: item.id,
        position: item.position,
        title: item.title,
        startsAt: new Date(item.starts_at),
        endsAt: ends.get(item.id) ?? endsAt,
        neededPositionId: item.needed_position_id,
        needsSong: item.needs_song,
        songCount: item.songs.length,
      })),
    };
    const assignments = row.assignments.flatMap((a) => {
      const position = positionById.get(a.position_id);
      return position
        ? [
            {
              id: a.id,
              eventId: row.id,
              itemId: a.program_item_id,
              positionId: a.position_id,
              ministryId: position.ministryId,
              personId: a.person_id,
              personName: a.person?.name ?? "",
              personPhoto: a.person?.photo_path ?? null,
              status: a.status,
            },
          ]
        : [];
    });
    return { event, assignments };
  });
  const kept = rows.filter(({ event, assignments }) => keep(event, assignments, ministries));

  // Escalar's warnings need everyone's assignments of each day shown.
  const days = [...new Set(kept.map(({ event }) => localDayKey(event.startsAt)))];
  const [busyDays, unavailability] = await Promise.all([
    Promise.all(days.map((day) => supabase.rpc("assignments_on_day", { day }))),
    days.length === 0
      ? Promise.resolve({ data: [], error: null })
      : supabase
          .from("unavailability_dates")
          .select("person_id, starts_on, ends_on")
          .lte("starts_on", days[days.length - 1])
          .gte("ends_on", days[0]),
  ]);
  for (const result of [...busyDays, unavailability]) {
    if (result.error) throw new Error(`Schedule: ${result.error.message}`);
  }

  const fillersOf: Record<string, string[]> = {};
  for (const { person_id, position_id } of fillers.data ?? []) {
    (fillersOf[position_id] ??= []).push(person_id);
  }

  return {
    events: kept.map(({ event }) => event),
    ministries,
    sermonPositionIds: new Set(
      (ministriesResult.data ?? []).flatMap((m) =>
        m.positions.filter((p) => p.is_sermon).map((p) => p.id),
      ),
    ),
    assignments: kept.flatMap(({ assignments }) => assignments),
    options: {
      people: (people.data ?? []).map((p) => ({
        id: p.id,
        name: p.name,
        hasLogin: p.user_id !== null,
        photoPath: p.photo_path,
      })),
      fillers: fillersOf,
      busy: busyDays.flatMap((result) =>
        (result.data ?? []).map((b) => ({
          personId: b.person_id,
          eventId: b.event_id,
          positionId: b.position_id,
          status: b.status,
          eventStatus: b.event_status,
          startsAt: new Date(b.starts_at),
          endsAt: new Date(b.ends_at),
          label: positionLabel({
            ministry: { id: "", name: b.ministry_name, sortOrder: b.ministry_sort_order },
            position: { name: b.position_name, sortOrder: b.position_sort_order },
          }),
        })),
      ),
      // The view's columns are never null; the generated types can't tell.
      unavailability: (unavailability.data ?? []).flatMap((u) =>
        u.person_id && u.starts_on && u.ends_on
          ? [{ personId: u.person_id, startsOn: u.starts_on, endsOn: u.ends_on }]
          : [],
      ),
    },
  };
}

/** A celebration's Louvor items with their songs ("Músicas por sábado"). */
export type CelebrationSongs = {
  id: string;
  title: string;
  startsAt: Date;
  status: GridEvent["status"];
  items: {
    id: string;
    title: string;
    startsAt: Date;
    /** Its own level: the most open a day's file may be. */
    visibility: "public" | "members" | "team" | "ministry";
    needsSong: boolean;
    /** In order, as the program editor and the song picker use them. */
    songs: EditorSong[];
  }[];
};

/**
 * The celebrations between `from` and `to` (RLS: those I can see), each
 * with the items that need a song or have one, their songs in order (the
 * day's key, notes, the library song's references).
 */
export async function loadCelebrationSongs(from: Date, to: Date): Promise<CelebrationSongs[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("events")
    .select(
      `id, title, starts_at, status, category:event_categories!inner(is_worship), items:program_items(id, position, title, starts_at, visibility, needs_song, songs:program_item_songs(id, position, created_at, free_title, key, notes, files:attachments(${ATTACHMENT_COLUMNS}), song:songs(id, title, default_key, notes, links, files:attachments(${ATTACHMENT_COLUMNS}))))` as const,
    )
    .eq("category.is_worship", true)
    .gte("starts_at", from.toISOString())
    .lt("starts_at", to.toISOString())
    .order("starts_at");
  if (error) throw new Error(`Songs by celebration: ${error.message}`);

  return data.map((row) => ({
    id: row.id,
    title: row.title,
    startsAt: new Date(row.starts_at),
    status: row.status,
    items: [...row.items]
      .sort((a, b) => a.position - b.position)
      .filter((item) => item.needs_song || item.songs.length > 0)
      .map((item) => ({
        id: item.id,
        title: item.title,
        startsAt: new Date(item.starts_at),
        visibility: item.visibility,
        needsSong: item.needs_song,
        songs: [...item.songs]
          .sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at))
          .map((use): EditorSong => {
            const song = use.song && {
              id: use.song.id,
              title: use.song.title,
              defaultKey: use.song.default_key,
              notes: use.song.notes,
              links: parseSongLinks(use.song.links),
              files: toAttachmentViews(use.song.files),
            };
            const { title, key } = songOfTheDay({ freeTitle: use.free_title, key: use.key, song });
            return {
              id: use.id,
              title,
              key,
              dayKey: use.key,
              notes: use.notes,
              files: toAttachmentViews(use.files),
              song,
            };
          }),
      })),
  }));
}
