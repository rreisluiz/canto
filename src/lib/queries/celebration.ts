import "server-only";
import type { EventCardData } from "@/components/EventCard";
import type { TimelineItem } from "@/components/ProgramTimeline";
import type { Person } from "@/lib/auth";
import { groupTeamByMinistry, servingPeople, type TeamGroup } from "@/lib/domain/assignments";
import { songReferences, type AttachmentView } from "@/lib/domain/attachments";
import { deriveSetlist, itemEndTimes } from "@/lib/domain/program";
import { parseSongLinks, songOfTheDay, songsLine } from "@/lib/domain/songs";
import { formatTime } from "@/lib/domain/time";
import type { SongLink, TeamAssignment } from "@/lib/domain/types";
import { ATTACHMENT_COLUMNS, toAttachmentViews } from "@/lib/queries/attachments";
import { HIGHLIGHT_COLUMNS, highlightsOf } from "@/lib/queries/highlights";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";

/** An assignment of the celebration, with what the page shows around it. */
export type CelebrationAssignment = TeamAssignment & {
  id: string;
  programItemId: string | null;
  /** The linked program item's title; null when event-wide or not visible to me. */
  itemTitle: string | null;
  ministry: TeamAssignment["ministry"] & { guidelines: string | null };
};

/** One song of "Músicas do dia". */
export type SetlistEntry = {
  number: number;
  title: string;
  key: string | null;
  links: readonly SongLink[];
  /** Its files: this day's first, then the repertoire's (Slice 7). */
  files: AttachmentView[];
  /** "Louvor 2 · tom sobe no fim": the item's title, then the day's notes. */
  meta: string;
};

export type Celebration = {
  event: EventCardData;
  /** Who organizes it (edits its program with the admin); null for older events. */
  organizerId: string | null;
  /** "Coordenação deste sábado"; null = any leader. */
  coordinatorId: string | null;
  /** Made from the fixed Saturday schedule: any leader edits it. */
  fixed: boolean;
  /** When its program was published; null = rascunho. */
  programPublishedAt: Date | null;
  items: TimelineItem[];
  team: TeamGroup<CelebrationAssignment>[];
  setlist: SetlistEntry[];
  /** My own assignments in this celebration. */
  mine: CelebrationAssignment[];
  /** The event's own files and links (Slice 7). */
  files: AttachmentView[];
};

/**
 * One celebration as I may see it (RLS hides team-only items from people
 * outside the team), or null when it doesn't exist, I can't see it, or it is
 * not a celebration (with `worshipOnly` false, any event).
 */
export async function loadCelebration(
  id: string,
  person: Person,
  worshipOnly = true,
): Promise<Celebration | null> {
  const supabase = await createClient();
  const [eventResult, itemsResult, assignmentsResult, filesResult] = await Promise.all([
    supabase
      .from("events")
      .select(
        `id, title, starts_at, ends_at, status, cancel_reason, organizer_id, coordinator_id, fixed_schedule_id, program_published_at, category:event_categories(is_worship), location:locations(name), ${HIGHLIGHT_COLUMNS}` as const,
      )
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("program_items")
      .select(
        `id, position, title, starts_at, ends_at, visibility, files:attachments(${ATTACHMENT_COLUMNS}), songs:program_item_songs(position, free_title, key, notes, files:attachments(${ATTACHMENT_COLUMNS}), song:songs(title, default_key, links, files:attachments(${ATTACHMENT_COLUMNS})))` as const,
      )
      .eq("event_id", id)
      .order("position"),
    supabase
      .from("assignments")
      .select(
        "id, person_id, program_item_id, status, person:people_public(name, photo_path), position:positions(name, sort_order, ministry:ministries(id, name, sort_order, guidelines))",
      )
      .eq("event_id", id),
    supabase.from("attachments").select(ATTACHMENT_COLUMNS).eq("event_id", id),
  ]);
  if (filesResult.error) throw new Error(`Files: ${filesResult.error.message}`);
  if (eventResult.error) throw new Error(`Celebration: ${eventResult.error.message}`);
  if (itemsResult.error) throw new Error(`Program: ${itemsResult.error.message}`);
  if (assignmentsResult.error) throw new Error(`Team: ${assignmentsResult.error.message}`);

  const row = eventResult.data;
  if (!row || (worshipOnly && !row.category.is_worship)) return null;

  const event: EventCardData = {
    id: row.id,
    title: row.title,
    startsAt: new Date(row.starts_at),
    endsAt: new Date(row.ends_at),
    status: row.status,
    cancelReason: row.cancel_reason,
    isWorship: row.category.is_worship,
    locationName: row.location?.name ?? null,
    highlights: highlightsOf(row),
  };

  const program = itemsResult.data.map((item) => ({
    id: item.id,
    position: item.position,
    title: item.title,
    startsAt: new Date(item.starts_at),
    endsAt: item.ends_at ? new Date(item.ends_at) : null,
    visibility: item.visibility,
    files: toAttachmentViews(item.files),
    songs: item.songs.map((use) => ({
      position: use.position,
      notes: use.notes,
      // This day's files first, then the repertoire's (songReferences).
      files: songReferences(toAttachmentViews(use.files), {
        files: toAttachmentViews(use.song?.files),
        links: [],
      }).flatMap((ref) => (ref.kind === "attachment" ? [ref.attachment] : [])),
      ...songOfTheDay({
        freeTitle: use.free_title,
        key: use.key,
        song: use.song && {
          title: use.song.title,
          defaultKey: use.song.default_key,
          links: parseSongLinks(use.song.links),
        },
      }),
    })),
  }));
  const itemTitles = new Map(program.map((item) => [item.id, item.title]));

  const assignments = assignmentsResult.data.map(
    (a): CelebrationAssignment => ({
      id: a.id,
      personId: a.person_id,
      personName: a.person?.name ?? "",
      personPhoto: a.person?.photo_path ?? null,
      status: a.status,
      programItemId: a.program_item_id,
      itemTitle: a.program_item_id ? (itemTitles.get(a.program_item_id) ?? null) : null,
      position: { name: a.position.name, sortOrder: a.position.sort_order },
      ministry: {
        id: a.position.ministry.id,
        name: a.position.ministry.name,
        sortOrder: a.position.ministry.sort_order,
        guidelines: a.position.ministry.guidelines,
      },
    }),
  );
  const byItem = Map.groupBy(
    assignments.filter((a) => a.programItemId),
    (a) => a.programItemId,
  );

  const items = itemEndTimes(program, event.endsAt).map(
    ({ songs, ...item }): TimelineItem => ({
      ...item,
      songs: songsLine(songs),
      songList: [...songs].sort((a, b) => a.position - b.position).map((song) => ({ title: song.title, key: song.key })),
      until: item.endsAt ? t.program.until(formatTime(item.endsAt)) : null,
      people: servingPeople(byItem.get(item.id) ?? []),
    }),
  );

  const setlist = deriveSetlist(program).map(
    ({ number, item, song }): SetlistEntry => ({
      number,
      title: song.title,
      key: song.key,
      links: song.links,
      files: song.files,
      meta: [item.title, song.notes].filter(Boolean).join(" · "),
    }),
  );

  return {
    event,
    organizerId: row.organizer_id,
    coordinatorId: row.coordinator_id,
    fixed: row.fixed_schedule_id !== null,
    programPublishedAt: row.program_published_at ? new Date(row.program_published_at) : null,
    items,
    team: groupTeamByMinistry(assignments),
    setlist,
    mine: assignments.filter((a) => a.personId === person.id),
    files: toAttachmentViews(filesResult.data),
  };
}
