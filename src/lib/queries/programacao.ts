import "server-only";
import type { EventCardData } from "@/components/EventCard";
import { groupTeamByMinistry, servingPeople, type TeamGroup } from "@/lib/domain/assignments";
import { calendarWindow } from "@/lib/domain/calendar";
import {
  programReadiness,
  readinessBadges,
  type ReadinessAssignment,
  type ReadinessBadge,
  type ReadinessIssue,
} from "@/lib/domain/readiness";
import { parseSongLinks, songOfTheDay } from "@/lib/domain/songs";
import type { TeamAssignment, VisibilityLevel } from "@/lib/domain/types";
import { createClient } from "@/lib/supabase/server";

/** An event of the Programação list, with its readiness badges. */
export type ProgramListEvent = EventCardData & {
  visibility: VisibilityLevel;
  ministryName: string | null;
  badges: ReadinessBadge[];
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
      "id, title, starts_at, ends_at, status, cancel_reason, visibility, program_published_at, category:event_categories(is_worship), location:locations(name), ministry:ministries(name), items:program_items(id, position, title, needs_song, needed_position_id, songs:program_item_songs(id)), assignments(program_item_id, position_id, person_id, status)",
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
      badges: readinessBadges(issues),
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
  visibility: VisibilityLevel;
  neededPositionId: string | null;
  needsSong: boolean;
  /** "Tu és" in G: title and the day's key (else the song's own key). */
  songs: { title: string; key: string | null }[];
  /** Needs a song and has none (as in "Falta para sábado"). */
  missingSong: boolean;
  /** Who does it, declined left out. */
  people: { personId: string; personName: string }[];
  /** The needed position nobody fills yet: "Dízimos e Ofertas · Oração da oferta". */
  openPosition: string | null;
};

/** The positions of one ministry, for "Função necessária". */
export type PositionGroup = { ministry: string; positions: { id: string; name: string }[] };

export type ProgramEditorData = {
  event: EventCardData & {
    visibility: VisibilityLevel;
    ministryName: string | null;
    seriesId: string | null;
    organizerId: string | null;
    organizerName: string | null;
    publishedAt: Date | null;
  };
  items: EditorItem[];
  team: TeamGroup<TeamAssignment>[];
  /** "Falta para sábado". */
  issues: ReadinessIssue[];
  types: { id: string; name: string }[];
  positions: PositionGroup[];
};

/**
 * One event's program for the editor, as I may see it (Gestão pages are for
 * leaders and admin, who see drafts and Equipe items), or null when it
 * doesn't exist or I can't see it.
 */
export async function loadProgramEditor(id: string): Promise<ProgramEditorData | null> {
  const supabase = await createClient();
  const [eventResult, itemsResult, assignmentsResult, typesResult, ministriesResult] =
    await Promise.all([
      supabase
        .from("events")
        .select(
          "id, title, starts_at, ends_at, status, cancel_reason, visibility, series_id, organizer_id, program_published_at, category:event_categories(is_worship), location:locations(name), ministry:ministries(name), organizer:people_public!organizer_id(name)",
        )
        .eq("id", id)
        .maybeSingle(),
      supabase
        .from("program_items")
        .select(
          "id, position, title, description, type_id, starts_at, ends_at, visibility, needed_position_id, needs_song, type:program_item_types(name), songs:program_item_songs(position, free_title, key, song:songs(title, default_key, links))",
        )
        .eq("event_id", id)
        .order("position"),
      supabase
        .from("assignments")
        .select(
          "person_id, program_item_id, position_id, status, person:people_public(name), position:positions(name, sort_order, ministry:ministries(id, name, sort_order))",
        )
        .eq("event_id", id),
      supabase.from("program_item_types").select("id, name").order("sort_order").order("name"),
      supabase
        .from("ministries")
        .select("name, positions(id, name, sort_order)")
        .order("sort_order")
        .order("name"),
    ]);
  for (const result of [eventResult, itemsResult, assignmentsResult, typesResult, ministriesResult]) {
    if (result.error) throw new Error(`Program editor: ${result.error.message}`);
  }
  const row = eventResult.data;
  if (!row) return null;

  const assignments = (assignmentsResult.data ?? []).map(
    (a): TeamAssignment & ReadinessAssignment => ({
      itemId: a.program_item_id,
      positionId: a.position_id,
      personId: a.person_id,
      personName: a.person?.name ?? "",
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

  const positions: PositionGroup[] = (ministriesResult.data ?? []).flatMap((m) =>
    m.positions.length === 0
      ? [] // a group: no positions, never in escalas
      : [
          {
            ministry: m.name,
            positions: [...m.positions]
              .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name, "pt-BR"))
              .map((p) => ({ id: p.id, name: p.name })),
          },
        ],
  );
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

  const items = rawItems.map(
    (item): EditorItem => ({
      id: item.id,
      position: item.position,
      title: item.title,
      description: item.description,
      typeId: item.type_id,
      typeName: item.type?.name ?? null,
      startsAt: new Date(item.starts_at),
      endsAt: item.ends_at ? new Date(item.ends_at) : null,
      visibility: item.visibility,
      neededPositionId: item.needed_position_id,
      needsSong: item.needs_song,
      songs: [...item.songs]
        .sort((a, b) => a.position - b.position)
        .map((use) => {
          const { title, key } = songOfTheDay({
            freeTitle: use.free_title,
            key: use.key,
            song: use.song && {
              title: use.song.title,
              defaultKey: use.song.default_key,
              links: parseSongLinks(use.song.links),
            },
          });
          return { title, key };
        }),
      missingSong: missingSongs.has(item.id),
      people: servingPeople(byItem.get(item.id) ?? []),
      openPosition: openPosition(item.id),
    }),
  );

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
    },
    items,
    team: groupTeamByMinistry(assignments),
    issues,
    types: typesResult.data ?? [],
    positions,
  };
}
