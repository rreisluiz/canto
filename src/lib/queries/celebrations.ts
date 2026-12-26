import "server-only";
import type { EventCardData } from "@/components/EventCard";
import type { Person } from "@/lib/auth";
import {
  celebrationList,
  celebrationState,
  type CelebrationState,
  type YearGroup,
} from "@/lib/domain/celebrations";
import { programReadiness } from "@/lib/domain/readiness";
import { atLocalDateTime, localDayKey, startOfLocalDay } from "@/lib/domain/time";
import type { TemplateItem, VisibilityLevel } from "@/lib/domain/types";
import { loadMyAssignments, type MyTeamAssignment } from "@/lib/queries/events";
import { HIGHLIGHT_COLUMNS, highlightsOf } from "@/lib/queries/highlights";
import { createClient } from "@/lib/supabase/server";

/** A celebration on the Celebrações page. */
export type CelebrationCardData = EventCardData & {
  visibility: VisibilityLevel;
  organizerId: string | null;
  coordinatorId: string | null;
  /** Made from the fixed schedule: any leader edits it, nobody deletes it. */
  fixed: boolean;
  published: boolean;
  /** Where it stands, for leaders (upcoming ones only; past ones: null). */
  state: CelebrationState | null;
};

export type CelebrationListData = {
  current: CelebrationCardData | null;
  upcoming: CelebrationCardData[];
  /** More upcoming ones exist after these ("Ver mais"). */
  hasMore: boolean;
  /** The year asked for (`?ano=`), by month, newest first. */
  past: YearGroup<CelebrationCardData>;
  /** The years with past celebrations, newest first (the year selector). */
  years: number[];
  mine: MyTeamAssignment[];
};

// !inner lets the filter on the category drop the other events.
const CARD_COLUMNS =
  `id, title, starts_at, ends_at, status, cancel_reason, visibility, organizer_id, coordinator_id, fixed_schedule_id, program_published_at, category:event_categories!inner(is_worship), location:locations(name), ${HIGHLIGHT_COLUMNS}` as const;
const READINESS_COLUMNS =
  "items:program_items(id, position, title, needs_song, needed_position_id, songs:program_item_songs(id)), assignments(program_item_id, position_id, person_id, status)";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/**
 * The Celebrações page as I may see it (RLS): today's or the next
 * celebration, the next `upcomingCount` after it, and the past ones of
 * `year` (before today), with my assignments on all of them. Leaders get
 * each upcoming one's state (`celebrationState`); for members it is
 * computed from what they see and not shown.
 */
export async function loadCelebrationList(
  person: Person,
  now: Date,
  { upcomingCount, year }: { upcomingCount: number; year: number },
): Promise<CelebrationListData> {
  const supabase = await createClient();
  const today = startOfLocalDay(now);
  const yearStart = atLocalDateTime(`${year}-01-01`, "00:00") ?? today;
  const nextYearStart = atLocalDateTime(`${year + 1}-01-01`, "00:00") ?? today;
  const pastEnd = today.getTime() < nextYearStart.getTime() ? today : nextYearStart;

  const [upcomingResult, pastResult, firstResult] = await Promise.all([
    // Today's (current) + upcomingCount + 1, to know whether there are more.
    supabase
      .from("events")
      .select(`${CARD_COLUMNS}, ${READINESS_COLUMNS}`)
      .eq("category.is_worship", true)
      .is("proposed_at", null)
      .gte("starts_at", today.toISOString())
      .order("starts_at")
      .limit(upcomingCount + 2),
    supabase
      .from("events")
      .select(CARD_COLUMNS)
      .eq("category.is_worship", true)
      .is("proposed_at", null)
      .gte("starts_at", yearStart.toISOString())
      .lt("starts_at", pastEnd.toISOString())
      .order("starts_at", { ascending: false }),
    supabase
      .from("events")
      .select("starts_at, category:event_categories!inner(is_worship)")
      .eq("category.is_worship", true)
      .is("proposed_at", null)
      .lt("starts_at", today.toISOString())
      .order("starts_at")
      .limit(1)
      .maybeSingle(),
  ]);
  for (const result of [upcomingResult, pastResult, firstResult]) {
    if (result.error) throw new Error(`Celebrations: ${result.error.message}`);
  }

  const upcomingRows = (upcomingResult.data ?? []).map((row) => ({
    ...toCard(row),
    state: celebrationState(
      row,
      programReadiness(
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
        row.assignments.map((a) => ({
          itemId: a.program_item_id,
          positionId: a.position_id,
          personId: a.person_id,
          personName: "",
          status: a.status,
        })),
      ),
    ),
  }));
  const pastRows = (pastResult.data ?? []).map(toCard);
  const { current, upcoming, pastByYear } = celebrationList([...upcomingRows, ...pastRows], now);
  const shown = upcoming.slice(0, upcomingCount);

  const firstYear = firstResult.data
    ? Number(localDayKey(new Date(firstResult.data.starts_at)).slice(0, 4))
    : null;
  const thisYear = Number(localDayKey(now).slice(0, 4));
  const years =
    firstYear === null
      ? []
      : Array.from({ length: thisYear - firstYear + 1 }, (_, i) => thisYear - i);

  const ids = [current, ...shown, ...pastRows].flatMap((c) => (c ? [c.id] : []));
  return {
    current,
    upcoming: shown,
    hasMore: upcoming.length > shown.length,
    past: pastByYear.find((group) => group.year === year) ?? { year, months: [] },
    years,
    mine: await loadMyAssignments(person, ids),
  };
}

type CardRow = {
  id: string;
  title: string;
  starts_at: string;
  ends_at: string;
  status: EventCardData["status"];
  cancel_reason: string | null;
  visibility: VisibilityLevel;
  organizer_id: string | null;
  coordinator_id: string | null;
  fixed_schedule_id: string | null;
  program_published_at: string | null;
  location: { name: string } | null;
} & Parameters<typeof highlightsOf>[0];

function toCard(row: CardRow): CelebrationCardData {
  return {
    id: row.id,
    title: row.title,
    startsAt: new Date(row.starts_at),
    endsAt: new Date(row.ends_at),
    status: row.status,
    cancelReason: row.cancel_reason,
    isWorship: true,
    locationName: row.location?.name ?? null,
    visibility: row.visibility,
    highlights: highlightsOf(row),
    organizerId: row.organizer_id,
    coordinatorId: row.coordinator_id,
    fixed: row.fixed_schedule_id !== null,
    published: row.program_published_at !== null,
    state: null,
  };
}

/** The fixed Saturday schedule, as "+ Celebração extra" and its template need it. */
export type FixedScheduleData = {
  id: string;
  name: string;
  categoryId: string;
  weekday: number;
  /** "09:30": when the team arrives. */
  startTime: string;
  /** How much later the program begins. */
  arrivalMinutes: number;
  /** "12:25" */
  endTime: string;
  locationId: string | null;
  locationName: string | null;
  visibility: VisibilityLevel;
  templateId: string | null;
  templateName: string | null;
  templateItems: (TemplateItem & { id: string })[];
};

/**
 * The (first) fixed schedule with its template's items in order, or null
 * when there is none. Members read both (RLS).
 */
export async function loadFixedSchedule(supabase?: Supabase): Promise<FixedScheduleData | null> {
  const client = supabase ?? (await createClient());
  const { data, error } = await client
    .from("fixed_schedules")
    .select(
      "id, name, category_id, weekday, start_time, end_time, arrival_minutes, location_id, visibility, template_id, location:locations(name), template:program_templates(name, items:program_template_items(id, position, offset_minutes, duration_minutes, title, type_id, visibility, description, needed_position_id, needs_song, fixed_time))",
    )
    .order("created_at")
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`Fixed schedule: ${error.message}`);
  if (!data) return null;
  return {
    id: data.id,
    name: data.name,
    categoryId: data.category_id,
    weekday: data.weekday,
    // Postgres time is "09:30:00".
    startTime: data.start_time.slice(0, 5),
    arrivalMinutes: data.arrival_minutes,
    endTime: data.end_time.slice(0, 5),
    locationId: data.location_id,
    locationName: data.location?.name ?? null,
    visibility: data.visibility,
    templateId: data.template_id,
    templateName: data.template?.name ?? null,
    templateItems: [...(data.template?.items ?? [])]
      .sort((a, b) => a.position - b.position)
      .map((item) => ({
        id: item.id,
        position: item.position,
        offsetMinutes: item.offset_minutes,
        durationMinutes: item.duration_minutes,
        title: item.title,
        typeId: item.type_id,
        visibility: item.visibility,
        description: item.description,
        neededPositionId: item.needed_position_id,
        needsSong: item.needs_song,
        fixedTime: item.fixed_time,
      })),
  };
}

/** The celebration happening today, or the next one that isn't cancelled. */
export async function loadNextCelebrationId(now: Date): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("events")
    .select("id, category:event_categories!inner(is_worship)")
    .eq("category.is_worship", true)
    .eq("status", "scheduled")
    .is("proposed_at", null)
    .gte("ends_at", now.toISOString())
    .order("starts_at")
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`Next celebration: ${error.message}`);
  return data?.id ?? null;
}
