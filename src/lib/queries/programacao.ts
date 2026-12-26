import "server-only";
import type { EventCardData } from "@/components/EventCard";
import { groupTeamByMinistry, servingPeople, type TeamGroup } from "@/lib/domain/assignments";
import { calendarWindow } from "@/lib/domain/calendar";
import { itemEndTimes } from "@/lib/domain/program";
import {
  programReadiness,
  readinessBadges,
  type ReadinessAssignment,
  type ReadinessBadge,
  type ReadinessIssue,
} from "@/lib/domain/readiness";
import type { AttachmentView } from "@/lib/domain/attachments";
import { parseSongLinks, songOfTheDay } from "@/lib/domain/songs";
import { ATTACHMENT_COLUMNS, toAttachmentViews } from "@/lib/queries/attachments";
import type {
  BusyAssignment,
  SongLink,
  TeamAssignment,
  Unavailability,
  VisibilityLevel,
} from "@/lib/domain/types";
import { localDayKey } from "@/lib/domain/time";
import { positionLabel } from "@/lib/domain/whatsapp";
import type { EventHighlights } from "@/lib/domain/highlights";
import { HIGHLIGHT_COLUMNS, highlightsOf } from "@/lib/queries/highlights";
import { createClient } from "@/lib/supabase/server";

/** An event of the Programação list, with its readiness badges. */
export type ProgramListEvent = EventCardData & {
  visibility: VisibilityLevel;
  ministryName: string | null;
  badges: ReadinessBadge[];
  organizerId: string | null;
  /** Made from the fixed Saturday schedule: never deleted. */
  fixed: boolean;
  /** Escalas already confirmed or declined: deleting is then the admin's. */
  answeredCount: number;
};

/**
 * The events of the next 8 weeks that I may see (RLS), each with its
 * badges: Rascunho, Falta música, Vaga aberta (`programReadiness`).
 */
export async function loadProgramList(now: Date): Promise<ProgramListEvent[]> {
  const supabase = await createClient();
  const { from, to } = calendarWindow(now);
  const { data, error } = await supabase
    .from("events")
    .select(
      `id, title, starts_at, ends_at, status, cancel_reason, visibility, organizer_id, fixed_schedule_id, program_published_at, category:event_categories(is_worship), location:locations(name), ministry:ministries!visibility_ministry_id(name), items:program_items(id, position, title, needs_song, needed_position_id, songs:program_item_songs(id)), assignments(program_item_id, position_id, person_id, status), ${HIGHLIGHT_COLUMNS}` as const,
    )
    .gte("starts_at", from.toISOString())
    .lt("starts_at", to.toISOString())
    .order("starts_at");
  if (error) throw new Error(`Program list: ${error.message}`);

  return data.map((row): ProgramListEvent => {
    const issues = programReadiness(
      {
        status: row.status,
        programPublishedAt: row.program_published_at ? new Date(row.program_published_at) : null,
      },
      row.items.map((item) => ({
        id: item.id,
        position: item.position,
        title: item.title,
        needsSong: item.needs_song,
        neededPositionId: item.needed_position_id,
      })),
      row.items.flatMap((item) => item.songs.map(() => ({ itemId: item.id }))),
      // Names only matter for the editor's "… ainda não confirmou".
      row.assignments.map((a) => ({
        itemId: a.program_item_id,
        positionId: a.position_id,
        personId: a.person_id,
        personName: "",
        status: a.status,
      })),
    );
    return {
      id: row.id,
      title: row.title,
      startsAt: new Date(row.starts_at),
      endsAt: new Date(row.ends_at),
      status: row.status,
      cancelReason: row.cancel_reason,
      isWorship: row.category.is_worship,
      locationName: row.location?.name ?? null,
      visibility: row.visibility,
      ministryName: row.ministry?.name ?? null,
      highlights: highlightsOf(row),
      badges: readinessBadges(issues),
      organizerId: row.organizer_id,
      fixed: row.fixed_schedule_id !== null,
      answeredCount: row.assignments.filter((a) => a.status !== "pending").length,
    };
  });
}

/** One row of the program editor. */
export type EditorItem = {
  id: string;
  position: number;
  title: string;
  description: string | null;
  typeId: string | null;
  typeName: string | null;
  startsAt: Date;
  /** Explicit end; null = until the next item. */
  endsAt: Date | null;
  /** When it really ends (`itemEndTimes`): the slot of its assignments. */
  effectiveEndsAt: Date;
  visibility: VisibilityLevel;
  neededPositionId: string | null;
  needsSong: boolean;
  /** The item's songs in order (a medley has several). */
  songs: EditorSong[];
  /** Needs a song and has none (as in "Falta para sábado"). */
  missingSong: boolean;
  /** Who does it, declined left out. */
  people: { personId: string; personName: string; personPhoto: string | null }[];
  /** Its assignments, declined too (for "Escalar"). */
  assignments: EditorAssignment[];
  /** The needed position nobody fills yet: "Dízimos e Ofertas · Oração da oferta". */
  openPosition: string | null;
  /** Its files and links ("Anexos", Slice 7). */
  files: AttachmentView[];
};

/** One assignment as the "Escalar" dialog lists it. */
export type EditorAssignment = {
  id: string;
  personId: string;
  personName: string;
  personPhoto: string | null;
  positionId: string;
  ministryId: string;
  /** "Louvor · Vocal", or "Recepção" (`positionLabel`). */
  label: string;
  status: TeamAssignment["status"];
};

/** One song of a program item, as the editor and the song picker need it. */
export type EditorSong = {
  /** The `program_item_songs` row. */
  id: string;
  /** "Tu és", or an avulsa's free title. */
  title: string;
  /** What the chip shows: the day's key, else the song's own key. */
  key: string | null;
  /** The key saved for the day; null = the song's own key. */
  dayKey: string | null;
  /** "Só deste dia" note. */
  notes: string | null;
  /** "Só deste dia" files and links (Slice 7). */
  files: AttachmentView[];
  /** The library song ("Do repertório"); null for an avulsa. */
  song: {
    id: string;
    title: string;
    defaultKey: string | null;
    notes: string | null;
    links: SongLink[];
    /** Its files in the repertoire. */
    files: AttachmentView[];
  } | null;
};

/** The positions of one ministry, for "Função necessária" and "Escalar". */
export type PositionGroup = {
  ministryId: string;
  ministry: string;
  positions: { id: string; name: string }[];
};

/**
 * The ministries' positions for "Função necessária" and "Escalar", in sort
 * order. Groups (no positions) are left out: they are never in escalas.
 */
export function toPositionGroups(
  ministries: readonly {
    id: string;
    name: string;
    positions: { id: string; name: string; sort_order: number }[];
  }[],
): PositionGroup[] {
  return ministries.flatMap((m) =>
    m.positions.length === 0
      ? []
      : [
          {
            ministryId: m.id,
            ministry: m.name,
            positions: [...m.positions]
              .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name, "pt-BR"))
              .map((p) => ({ id: p.id, name: p.name })),
          },
        ],
  );
}

/** "Mensagem e louvor" in the editor: the event's lines and the lists to pick from. */
export type EditorLines = {
  theme: string | null;
  groupId: string | null;
  formatId: string | null;
  /** The lines as shown on the card (preachers read from the escala). */
  highlights: EventHighlights;
  groups: { id: string; name: string }[];
  formats: { id: string; name: string }[];
  /** The position whose assignee is "Mensagem com …"; null when none is set. */
  sermonPositionId: string | null;
};

export type ProgramEditorData = {
  event: EventCardData & {
    visibility: VisibilityLevel;
    ministryName: string | null;
    seriesId: string | null;
    organizerId: string | null;
    organizerName: string | null;
    publishedAt: Date | null;
    /** Made from the fixed Saturday schedule: any leader edits it, nobody deletes it. */
    fixed: boolean;
  };
  items: EditorItem[];
  /** Assignments for the whole event (no program item). */
  eventAssignments: EditorAssignment[];
  team: TeamGroup<TeamAssignment>[];
  /** "Falta para sábado". */
  issues: ReadinessIssue[];
  lines: EditorLines;
  types: { id: string; name: string }[];
  positions: PositionGroup[];
  /** The event's own files and links ("Anexos", Slice 7). */
  files: AttachmentView[];
};

/**
 * One event's program for the editor, as I may see it (Gestão pages are for
 * leaders and admin, who see drafts and Equipe items), or null when it
 * doesn't exist or I can't see it.
 */
export async function loadProgramEditor(id: string): Promise<ProgramEditorData | null> {
  const supabase = await createClient();
  const [
    eventResult,
    itemsResult,
    assignmentsResult,
    typesResult,
    ministriesResult,
    groupsResult,
    formatsResult,
    sermonResult,
    filesResult,
  ] = await Promise.all([
    supabase
      .from("events")
      .select(
        `id, title, starts_at, ends_at, status, cancel_reason, visibility, series_id, organizer_id, fixed_schedule_id, program_published_at, worship_group_id, worship_format_id, category:event_categories(is_worship), location:locations(name), ministry:ministries!visibility_ministry_id(name), organizer:people_public!organizer_id(name), ${HIGHLIGHT_COLUMNS}` as const,
      )
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("program_items")
      .select(
        `id, position, title, description, type_id, starts_at, ends_at, visibility, needed_position_id, needs_song, type:program_item_types(name), files:attachments(${ATTACHMENT_COLUMNS}), songs:program_item_songs(id, position, created_at, free_title, key, notes, files:attachments(${ATTACHMENT_COLUMNS}), song:songs(id, title, default_key, notes, links, files:attachments(${ATTACHMENT_COLUMNS})))` as const,
      )
      .eq("event_id", id)
      .order("position"),
    supabase
      .from("assignments")
      .select(
        "id, person_id, program_item_id, position_id, status, person:people_public(name, photo_path), position:positions(name, sort_order, ministry:ministries(id, name, sort_order))",
      )
      .eq("event_id", id),
    supabase.from("program_item_types").select("id, name, archived_at").order("sort_order").order("name"),
    supabase
      .from("ministries")
      .select("id, name, positions(id, name, sort_order)")
      .order("sort_order")
      .order("name"),
    supabase.from("worship_groups").select("id, name, active").order("sort_order").order("name"),
    supabase.from("worship_formats").select("id, name, active").order("sort_order").order("name"),
    supabase.from("positions").select("id").eq("is_sermon", true).maybeSingle(),
    supabase.from("attachments").select(ATTACHMENT_COLUMNS).eq("event_id", id),
  ]);
  for (const result of [
    eventResult,
    itemsResult,
    assignmentsResult,
    typesResult,
    ministriesResult,
    groupsResult,
    formatsResult,
    sermonResult,
    filesResult,
  ]) {
    if (result.error) throw new Error(`Program editor: ${result.error.message}`);
  }
  const row = eventResult.data;
  if (!row) return null;

  const assignments = (assignmentsResult.data ?? []).map(
    (a): TeamAssignment & ReadinessAssignment & { id: string } => ({
      id: a.id,
      itemId: a.program_item_id,
      positionId: a.position_id,
      personId: a.person_id,
      personName: a.person?.name ?? "",
      personPhoto: a.person?.photo_path ?? null,
      status: a.status,
      position: { name: a.position.name, sortOrder: a.position.sort_order },
      ministry: {
        id: a.position.ministry.id,
        name: a.position.ministry.name,
        sortOrder: a.position.ministry.sort_order,
      },
    }),
  );
  const byItem = Map.groupBy(
    assignments.filter((a) => a.itemId),
    (a) => a.itemId,
  );
  const forDialog = (list: readonly (typeof assignments)[number][]): EditorAssignment[] =>
    list.map((a) => ({
      id: a.id,
      personId: a.personId,
      personName: a.personName,
      personPhoto: a.personPhoto ?? null,
      positionId: a.positionId,
      ministryId: a.ministry.id,
      label: positionLabel(a),
      status: a.status,
    }));

  const positions = toPositionGroups(ministriesResult.data ?? []);
  const positionLabels = new Map(
    positions.flatMap((g) => g.positions.map((p) => [p.id, `${g.ministry} · ${p.name}`] as const)),
  );

  const rawItems = itemsResult.data ?? [];
  const issues = programReadiness(
    {
      status: row.status,
      programPublishedAt: row.program_published_at ? new Date(row.program_published_at) : null,
    },
    rawItems.map((item) => ({
      id: item.id,
      position: item.position,
      title: item.title,
      needsSong: item.needs_song,
      neededPositionId: item.needed_position_id,
    })),
    rawItems.flatMap((item) => item.songs.map(() => ({ itemId: item.id }))),
    assignments,
  );
  const openPositions = new Map(
    issues.flatMap((issue) =>
      issue.kind === "open_position" ? [[issue.itemId, issue.positionId] as const] : [],
    ),
  );
  const missingSongs = new Set(
    issues.flatMap((issue) => (issue.kind === "missing_song" ? [issue.itemId] : [])),
  );
  const openPosition = (itemId: string) => {
    const positionId = openPositions.get(itemId);
    return positionId ? (positionLabels.get(positionId) ?? "") : null;
  };

  const eventEndsAt = new Date(row.ends_at);
  const endOf = new Map(
    itemEndTimes(
      rawItems.map((item) => ({
        id: item.id,
        position: item.position,
        startsAt: new Date(item.starts_at),
        endsAt: item.ends_at ? new Date(item.ends_at) : null,
      })),
      eventEndsAt,
    ).map((item) => [item.id, item.effectiveEndsAt] as const),
  );

  const items = rawItems.map((item): EditorItem => ({
    id: item.id,
    position: item.position,
    title: item.title,
    description: item.description,
    typeId: item.type_id,
    typeName: item.type?.name ?? null,
    startsAt: new Date(item.starts_at),
    endsAt: item.ends_at ? new Date(item.ends_at) : null,
    effectiveEndsAt: endOf.get(item.id) ?? eventEndsAt,
    visibility: item.visibility,
    neededPositionId: item.needed_position_id,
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
        const { title, key } = songOfTheDay({
          freeTitle: use.free_title,
          key: use.key,
          song,
        });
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
    missingSong: missingSongs.has(item.id),
    people: servingPeople(byItem.get(item.id) ?? []),
    assignments: forDialog(byItem.get(item.id) ?? []),
    openPosition: openPosition(item.id),
    files: toAttachmentViews(item.files),
  }));

  return {
    event: {
      id: row.id,
      title: row.title,
      startsAt: new Date(row.starts_at),
      endsAt: new Date(row.ends_at),
      status: row.status,
      cancelReason: row.cancel_reason,
      isWorship: row.category.is_worship,
      locationName: row.location?.name ?? null,
      visibility: row.visibility,
      ministryName: row.ministry?.name ?? null,
      seriesId: row.series_id,
      organizerId: row.organizer_id,
      organizerName: row.organizer?.name ?? null,
      publishedAt: row.program_published_at ? new Date(row.program_published_at) : null,
      fixed: row.fixed_schedule_id !== null,
    },
    items,
    eventAssignments: forDialog(assignments.filter((a) => a.itemId === null)),
    team: groupTeamByMinistry(assignments),
    issues,
    lines: {
      theme: row.message_theme,
      groupId: row.worship_group_id,
      formatId: row.worship_format_id,
      highlights: highlightsOf(row),
      // Inactive entries stay listed only while this event uses them.
      groups: (groupsResult.data ?? [])
        .filter((g) => g.active || g.id === row.worship_group_id)
        .map(({ id, name }) => ({ id, name })),
      formats: (formatsResult.data ?? [])
        .filter((f) => f.active || f.id === row.worship_format_id)
        .map(({ id, name }) => ({ id, name })),
      sermonPositionId: sermonResult.data?.id ?? null,
    },
    // Archived types stay listed only while an item of this event has them.
    types: (typesResult.data ?? [])
      .filter((type) => type.archived_at === null || (itemsResult.data ?? []).some((i) => i.type_id === type.id))
      .map(({ id, name }) => ({ id, name })),
    positions,
    files: toAttachmentViews(filesResult.data),
  };
}

/** Someone the "Escalar" picker lists. */
export type AssignPerson = { id: string; name: string; hasLogin: boolean; photoPath: string | null };

/** Another assignment of the day, for the overload warning: "Mídia · Filmagem". */
export type BusyEntry = BusyAssignment & { label: string };

/** What the "Escalar" dialog needs besides the event's own assignments. */
export type AssignOptions = {
  /** Active people, with or without login. */
  people: AssignPerson[];
  /** Position id → the people who fill it (`person_positions`). */
  fillers: Record<string, string[]>;
  /** Everyone's assignments on the event's day (`assignments_on_day`). */
  busy: BusyEntry[];
  /** Unavailability covering the event's day (dates only). */
  unavailability: Unavailability[];
};

/**
 * The picker's data for one event day: who can be assigned, who fills which
 * position, everyone's assignments that day (also on events I can't see:
 * person, position and times only) and who is unavailable. Leaders and
 * admin only (RLS: `people`, `unavailability_dates`, `assignments_on_day`).
 */
export async function loadAssignOptions(eventStartsAt: Date): Promise<AssignOptions> {
  const supabase = await createClient();
  const day = localDayKey(eventStartsAt);
  const [people, fillers, busy, unavailability] = await Promise.all([
    supabase.from("people").select("id, name, user_id, photo_path").eq("active", true).order("name"),
    supabase.from("person_positions").select("person_id, position_id"),
    supabase.rpc("assignments_on_day", { day }),
    supabase
      .from("unavailability_dates")
      .select("person_id, starts_on, ends_on")
      .lte("starts_on", day)
      .gte("ends_on", day),
  ]);
  for (const result of [people, fillers, busy, unavailability]) {
    if (result.error) throw new Error(`Assign options: ${result.error.message}`);
  }

  const fillersOf: Record<string, string[]> = {};
  for (const { person_id, position_id } of fillers.data ?? []) {
    (fillersOf[position_id] ??= []).push(person_id);
  }
  return {
    people: (people.data ?? []).map((p) => ({
      id: p.id,
      name: p.name,
      hasLogin: p.user_id !== null,
      photoPath: p.photo_path,
    })),
    fillers: fillersOf,
    busy: (busy.data ?? []).map((b) => ({
      personId: b.person_id,
      eventId: b.event_id,
      positionId: b.position_id,
      status: b.status,
      eventStatus: b.event_status,
      startsAt: new Date(b.starts_at),
      endsAt: new Date(b.ends_at),
      label: positionLabel({
        ministry: {
          id: "",
          name: b.ministry_name,
          sortOrder: b.ministry_sort_order,
        },
        position: { name: b.position_name, sortOrder: b.position_sort_order },
      }),
    })),
    // The view's columns are never null; the generated types can't tell.
    unavailability: (unavailability.data ?? []).flatMap((u) =>
      u.person_id && u.starts_on && u.ends_on
        ? [{ personId: u.person_id, startsOn: u.starts_on, endsOn: u.ends_on }]
        : [],
    ),
  };
}
