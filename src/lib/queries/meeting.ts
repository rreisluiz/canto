import "server-only";
import type { LocalDate } from "@/lib/domain/types";
import { createClient } from "@/lib/supabase/server";

export type MeetingPerson = { id: string; name: string; photoPath: string | null };
export type MeetingTopic = {
  id: string;
  title: string;
  done: boolean;
  by: string | null;
  mine: boolean;
};
export type MeetingDecisionRow = {
  id: string;
  body: string;
  responsibleId: string | null;
  responsible: string | null;
  dueOn: LocalDate | null;
  /** What it became: an event or a restricted period. */
  became: "event" | "restriction" | null;
};
export type Meeting = {
  eventId: string;
  secretaryId: string | null;
  secretary: string | null;
  startedAt: Date | null;
  closedAt: Date | null;
  readsMinutes: boolean;
  writesMinutes: boolean;
  topics: MeetingTopic[];
  /** The ata, only for who reads it. */
  minutes: {
    body: string;
    openToLeaders: boolean;
    updatedAt: Date;
    updatedBy: string | null;
    closedBy: string | null;
    participants: MeetingPerson[];
    decisions: MeetingDecisionRow[];
    addenda: { id: string; body: string; author: string | null; at: Date }[];
  } | null;
};

/** An event's pauta and ata as I may see them; null when it isn't a meeting. */
export async function loadMeeting(eventId: string, meId: string): Promise<Meeting | null> {
  const supabase = await createClient();
  const [status, topics, record, participants, decisions, addenda] = await Promise.all([
    supabase.rpc("meeting_status", { e: eventId }).maybeSingle(),
    supabase
      .from("meeting_topics")
      .select("id, title, done, added_by, by:people_public(name)")
      .eq("event_id", eventId)
      .order("position")
      .order("created_at"),
    supabase
      .from("meeting_records")
      .select(
        "body, open_to_leaders, updated_at, updater:people_public!meeting_records_updated_by_fkey(name), closer:people_public!meeting_records_closed_by_fkey(name)",
      )
      .eq("event_id", eventId)
      .maybeSingle(),
    supabase
      .from("meeting_participants")
      .select("person:people_public(id, name, photo_path)")
      .eq("event_id", eventId),
    supabase
      .from("meeting_decisions")
      .select(
        "id, body, responsible_id, due_on, responsible:people_public(name), events!events_decision_id_fkey(id), space_bookings(id)",
      )
      .eq("event_id", eventId)
      .order("position")
      .order("created_at"),
    supabase
      .from("meeting_addenda")
      .select("id, body, created_at, author:people_public(name)")
      .eq("event_id", eventId)
      .order("created_at"),
  ]);
  for (const result of [status, topics, record, participants, decisions, addenda]) {
    if (result.error) throw new Error(`Meeting: ${result.error.message}`);
  }
  const row = status.data;
  if (!row) return null;
  const date = (text: string | null) => (text ? new Date(text) : null);
  return {
    eventId,
    secretaryId: row.secretary_id,
    secretary: row.secretary_name,
    startedAt: date(row.started_at),
    closedAt: date(row.closed_at),
    readsMinutes: row.reads_minutes,
    writesMinutes: row.writes_minutes,
    topics: (topics.data ?? []).map((topic) => ({
      id: topic.id,
      title: topic.title,
      done: topic.done,
      by: topic.by?.name ?? null,
      mine: topic.added_by === meId,
    })),
    minutes: record.data && {
      body: record.data.body,
      openToLeaders: record.data.open_to_leaders,
      updatedAt: new Date(record.data.updated_at),
      updatedBy: record.data.updater?.name ?? null,
      closedBy: record.data.closer?.name ?? null,
      participants: (participants.data ?? [])
        .flatMap(({ person }) =>
          person?.id && person.name
            ? [{ id: person.id, name: person.name, photoPath: person.photo_path }]
            : [],
        )
        .sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
      decisions: (decisions.data ?? []).map((d) => ({
        id: d.id,
        body: d.body,
        responsibleId: d.responsible_id,
        responsible: d.responsible?.name ?? null,
        dueOn: d.due_on,
        became: d.events.length > 0 ? "event" : d.space_bookings.length > 0 ? "restriction" : null,
      })),
      addenda: (addenda.data ?? []).map((a) => ({
        id: a.id,
        body: a.body,
        author: a.author?.name ?? null,
        at: new Date(a.created_at),
      })),
    },
  };
}

export type DecisionFound = {
  id: string;
  body: string;
  responsible: string | null;
  dueOn: LocalDate | null;
  eventId: string;
  meeting: string;
  meetingAt: Date;
  became: "event" | "restriction" | null;
};

/** Every decision I may read, newest meeting first; the page filters by words. */
export async function loadDecisions(): Promise<DecisionFound[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("meeting_decisions")
    .select(
      "id, body, due_on, event_id, responsible:people_public(name), record:meeting_records(event:events(title, starts_at)), events!events_decision_id_fkey(id), space_bookings(id)",
    )
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) throw new Error(`Decisions: ${error.message}`);
  return data
    .flatMap((row) => {
      const meeting = row.record?.event;
      if (!meeting) return [];
      return [
        {
          id: row.id,
          body: row.body,
          responsible: row.responsible?.name ?? null,
          dueOn: row.due_on,
          eventId: row.event_id,
          meeting: meeting.title,
          meetingAt: new Date(meeting.starts_at),
          became:
            row.events.length > 0
              ? ("event" as const)
              : row.space_bookings.length > 0
                ? ("restriction" as const)
                : null,
        },
      ];
    })
    .sort((a, b) => b.meetingAt.getTime() - a.meetingAt.getTime());
}
