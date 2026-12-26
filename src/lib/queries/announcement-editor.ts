import "server-only";
import {
  announcementState,
  type AnnouncementState,
  type AnnouncementTarget,
} from "@/lib/domain/announcements";
import { localDayKey, startOfLocalDay } from "@/lib/domain/time";
import type { Audience } from "@/lib/domain/types";
import {
  ANNOUNCEMENT_COLUMNS,
  displayOf,
  eventLink,
  targetLabels,
  toAnnouncement,
  type AnnouncementView,
} from "@/lib/queries/announcements";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";

/** A row of the editor's list (Mídia › Avisos). */
export type EditorAnnouncement = AnnouncementView & { state: AnnouncementState };

/**
 * Every aviso, for the editor (Mídia e Comunicação leaders and admin: RLS
 * gives posters all of them): published, scheduled, expired and hidden,
 * automatic ones too, the newest first (at most 100).
 */
export async function loadEditorAnnouncements(now: Date): Promise<EditorAnnouncement[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("announcements")
    .select(ANNOUNCEMENT_COLUMNS)
    .order("publish_at", { ascending: false })
    .limit(100);
  if (error) throw new Error(`Avisos (editor): ${error.message}`);
  const labelsOf = await targetLabels(supabase, data, now);
  return data.map((row) => {
    const announcement = toAnnouncement(row);
    return {
      ...announcement,
      display: displayOf(announcement),
      forMe: false,
      author:
        row.author?.id && row.author.name
          ? { id: row.author.id, name: row.author.name, photoPath: row.author.photo_path }
          : null,
      event: row.event ? eventLink(row.event) : null,
      targetLabels: announcement.audience === "targeted" ? labelsOf(row) : [],
      state: announcementState(announcement, now),
    };
  });
}

/** A target the picker offers. */
export type TargetOption = {
  kind: AnnouncementTarget["kind"];
  id: string;
  name: string;
  /** "grupo", "sábado, 31 out", or nothing. */
  detail: string | null;
  photoPath?: string | null;
  /** The people it reaches who have a login (for "Quem vai ver"). */
  peopleIds: string[];
};

/** An event the aviso can link to. */
export type LinkableEvent = { id: string; title: string; startsAt: Date; endsAt: Date };

export type AnnouncementFormData = {
  targets: TargetOption[];
  events: LinkableEvent[];
  /** Members with a login, for Membros. */
  members: number;
  /** People with a login. */
  withLogin: string[];
  /** The aviso being edited, when editing a manual one. */
  initial: {
    id: string;
    title: string;
    body: string;
    audience: Audience;
    targets: AnnouncementTarget[];
    eventId: string | null;
    publishAt: Date;
    expiresAt: Date | null;
    hiddenAt: Date | null;
    pinned: boolean;
    sendEmail: boolean;
    /** When it was emailed ("Também enviar por e-mail"); null = not yet. */
    emailedAt: Date | null;
  } | null;
};

/**
 * The editor's options: ministries and groups (the people of each with a
 * login: a membership or a position), the events of the last week and the
 * next 16 (their team: escalas and guests with a login), and people with a
 * login; plus the aviso to edit (`id`), or null when it is new, unknown or
 * automatic (those aren't edited).
 */
export async function loadAnnouncementForm(
  id: string | null,
  now: Date,
): Promise<AnnouncementFormData & { automatic: boolean }> {
  const supabase = await createClient();
  const from = startOfLocalDay(new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000));
  const to = new Date(now.getTime() + 16 * 7 * 24 * 60 * 60 * 1000);
  const [ministries, memberships, positions, people, events, existing] = await Promise.all([
    supabase
      .from("ministries")
      .select("id, name, sort_order, positions(id)")
      .order("sort_order")
      .order("name"),
    supabase.from("ministry_members").select("person_id, ministry_id"),
    supabase.from("person_positions").select("person_id, position:positions(ministry_id)"),
    supabase
      .from("people")
      .select("id, name, photo_path, user_id")
      .eq("active", true)
      .not("user_id", "is", null)
      .order("name"),
    supabase
      .from("events")
      .select("id, title, starts_at, ends_at, assignments(person_id), guests:event_guests(person_id)")
      .is("proposed_at", null)
      .gte("starts_at", from.toISOString())
      .lt("starts_at", to.toISOString())
      .order("starts_at"),
    id
      ? supabase
          .from("announcements")
          .select(
            "id, title, body, audience, source, event_id, publish_at, expires_at, pinned, hidden_at, send_email, emailed_at, targets:announcement_targets(ministry_id, event_id, person_id)",
          )
          .eq("id", id)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);
  for (const result of [ministries, memberships, positions, people, events, existing]) {
    if (result.error) throw new Error(`Aviso form: ${result.error.message}`);
  }

  const withLogin = new Set((people.data ?? []).map((p) => p.id));
  const ministryPeople = new Map<string, Set<string>>();
  const add = (ministryId: string, personId: string) => {
    if (!withLogin.has(personId)) return;
    if (!ministryPeople.has(ministryId)) ministryPeople.set(ministryId, new Set());
    ministryPeople.get(ministryId)?.add(personId);
  };
  for (const m of memberships.data ?? []) add(m.ministry_id, m.person_id);
  for (const p of positions.data ?? []) add(p.position.ministry_id, p.person_id);

  const eventRows = events.data ?? [];
  const row = existing.data;
  const linkedId = row?.event_id ?? null;
  // The linked event stays in the list even when it is older than a week.
  if (linkedId && !eventRows.some((e) => e.id === linkedId)) {
    const { data } = await supabase
      .from("events")
      .select("id, title, starts_at, ends_at, assignments(person_id), guests:event_guests(person_id)")
      .eq("id", linkedId)
      .maybeSingle();
    if (data) eventRows.unshift(data);
  }

  const shortDay = (iso: string) => {
    const day = localDayKey(new Date(iso));
    return `${day.slice(8)}/${day.slice(5, 7)}`;
  };
  const targets: TargetOption[] = [
    ...(ministries.data ?? []).map((m) => ({
      kind: "ministry" as const,
      id: m.id,
      name: m.name,
      detail: m.positions.length === 0 ? t.avisosEditor.form.group : null,
      peopleIds: [...(ministryPeople.get(m.id) ?? [])],
    })),
    ...eventRows.map((e) => ({
      kind: "event" as const,
      id: e.id,
      name: e.title,
      detail: shortDay(e.starts_at),
      peopleIds: [
        ...new Set([...e.assignments, ...e.guests].map((a) => a.person_id).filter((p) => withLogin.has(p))),
      ],
    })),
    ...(people.data ?? []).map((p) => ({
      kind: "person" as const,
      id: p.id,
      name: p.name,
      detail: null,
      photoPath: p.photo_path,
      peopleIds: [p.id],
    })),
  ];

  const initial =
    row && row.source === "manual"
      ? {
          id: row.id,
          title: row.title,
          body: row.body,
          audience: row.audience,
          targets: row.targets.flatMap((target): AnnouncementTarget[] =>
            target.ministry_id
              ? [{ kind: "ministry", id: target.ministry_id }]
              : target.event_id
                ? [{ kind: "event", id: target.event_id }]
                : target.person_id
                  ? [{ kind: "person", id: target.person_id }]
                  : [],
          ),
          eventId: row.event_id,
          publishAt: new Date(row.publish_at),
          expiresAt: row.expires_at ? new Date(row.expires_at) : null,
          hiddenAt: row.hidden_at ? new Date(row.hidden_at) : null,
          pinned: row.pinned,
          sendEmail: row.send_email,
          emailedAt: row.emailed_at ? new Date(row.emailed_at) : null,
        }
      : null;

  return {
    targets,
    events: eventRows.map((e) => ({
      id: e.id,
      title: e.title,
      startsAt: new Date(e.starts_at),
      endsAt: new Date(e.ends_at),
    })),
    members: withLogin.size,
    withLogin: [...withLogin],
    initial,
    automatic: row?.source === "system",
  };
}
