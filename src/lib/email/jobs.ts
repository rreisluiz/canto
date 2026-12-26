import "server-only";
import type { SystemChange } from "@/lib/domain/announcements";
import { renderEmail } from "@/lib/domain/emails";
import {
  canReceive,
  dedupeKey,
  digestFor,
  digestKind,
  leaderSummaryFor,
  netChanges,
  parseEmailPrefs,
  urgentFor,
  type EscalaLine,
  type LogEntry,
  type Recipient,
} from "@/lib/domain/notifications";
import { firstName } from "@/lib/domain/people";
import { addLocalDays, atLocalDateTime, localDayKey } from "@/lib/domain/time";
import type { AssignmentStatus, SystemKind } from "@/lib/domain/types";
import { positionLabel } from "@/lib/domain/whatsapp";
import { createAdminClient } from "@/lib/supabase/admin";
import { enqueue, type OutboxEmail } from "./outbox";

// What the emails say and to whom (SPEC-6, Steps 6.3–6.4), read with the
// secret key: the daily job has no session, and the recipients' emails are
// read across people anyway. Every function here returns how many emails
// it queued; sending is `sendPending` (outbox.ts).

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Everyone who might get an email: active, with a login and an email. */
async function loadRecipients(admin: Admin): Promise<Map<string, Recipient & { lastDigestAt: Date | null }>> {
  const { data, error } = await admin.rpc("email_recipients");
  if (error) throw new Error(`Recipients: ${error.message}`);
  return new Map(
    data.map((row) => [
      row.person_id,
      {
        personId: row.person_id,
        name: row.name,
        email: row.email,
        active: true,
        hasLogin: true,
        lastSignInAt: row.last_sign_in_at ? new Date(row.last_sign_in_at) : null,
        prefs: parseEmailPrefs(row.email_prefs),
        lastDigestAt: row.last_digest_at ? new Date(row.last_digest_at) : null,
      },
    ]),
  );
}

/** One email to one recipient, rendered and ready for the outbox. */
function outboxEmail(
  recipient: Recipient,
  key: string,
  rendered: { subject: string; html: string; text: string },
  kind: OutboxEmail["kind"],
): OutboxEmail {
  return {
    personId: recipient.personId,
    toEmail: recipient.email ?? "",
    kind,
    dedupeKey: key,
    ...rendered,
  };
}

const positionText = (position: { name: string; ministry: { name: string } }) =>
  positionLabel({
    ministry: { id: "", name: position.ministry.name, sortOrder: 0 },
    position: { name: position.name, sortOrder: 0 },
  });

/**
 * The morning digest (Step 6.3): for each Ativo person, the escalas added
 * and removed since their last digest (or the last 24 hours) and
 * "Amanhã você serve" for tomorrow's (not declined), one email at most a
 * day (`digest:<person>:<date>`). Then everyone's `last_digest_at` moves to
 * now, so the next digest starts here.
 */
export async function enqueueDigests(now: Date, appUrl: string): Promise<number> {
  const admin = createAdminClient();
  if (!admin) return 0;
  const recipients = [...(await loadRecipients(admin)).values()].filter(
    (r) => canReceive(r, "digest") || canReceive(r, "reminder"),
  );
  if (recipients.length === 0) return 0;
  const ids = recipients.map((r) => r.personId);
  const since = (r: (typeof recipients)[number]) => r.lastDigestAt ?? new Date(now.getTime() - DAY_MS);
  const earliest = new Date(Math.min(...recipients.map((r) => since(r).getTime())));

  const today = localDayKey(now);
  const tomorrowFrom = atLocalDateTime(addLocalDays(today, 1), "00:00") ?? now;
  const tomorrowTo = atLocalDateTime(addLocalDays(today, 2), "00:00") ?? now;
  const [log, tomorrow] = await Promise.all([
    admin
      .from("assignment_log")
      .select("person_id, event_id, position_id, action, event_title, event_starts_at, event_ends_at, position_label, at")
      .in("person_id", ids)
      .gte("at", earliest.toISOString())
      .lte("at", now.toISOString()),
    admin
      .from("events")
      .select("id, title, starts_at, ends_at, assignments(person_id, position_id, status, position:positions(name, ministry:ministries(name)))")
      .eq("status", "scheduled")
      .is("proposed_at", null)
      .gte("starts_at", tomorrowFrom.toISOString())
      .lt("starts_at", tomorrowTo.toISOString()),
  ]);
  if (log.error) throw new Error(`Digest log: ${log.error.message}`);
  if (tomorrow.error) throw new Error(`Digest tomorrow: ${tomorrow.error.message}`);

  const loggedEvents = [...new Set(log.data.map((row) => row.event_id))];
  const current = loggedEvents.length
    ? await admin
        .from("assignments")
        .select("person_id, event_id, position_id")
        .in("person_id", ids)
        .in("event_id", loggedEvents)
    : { data: [], error: null };
  if (current.error) throw new Error(`Digest escalas: ${current.error.message}`);
  const existing = new Set(current.data.map((a) => `${a.person_id}|${a.event_id}|${a.position_id}`));

  const emails: OutboxEmail[] = [];
  for (const recipient of recipients) {
    const from = since(recipient);
    const entries: LogEntry[] = log.data
      .filter((row) => row.person_id === recipient.personId && new Date(row.at) >= from)
      .map((row) => ({
        eventId: row.event_id,
        positionId: row.position_id,
        title: row.event_title,
        startsAt: new Date(row.event_starts_at),
        endsAt: new Date(row.event_ends_at),
        positionLabel: row.position_label,
        action: row.action === "added" ? "added" : "removed",
        at: new Date(row.at),
      }));
    const mine = new Set(
      [...existing]
        .filter((key) => key.startsWith(`${recipient.personId}|`))
        .map((key) => key.slice(recipient.personId.length + 1)),
    );
    const { added, removed } = netChanges(entries, mine);
    const serving: EscalaLine[] = tomorrow.data.flatMap((event) =>
      event.assignments
        .filter((a) => a.person_id === recipient.personId && a.status !== "declined")
        .map((a) => ({
          eventId: event.id,
          positionId: a.position_id,
          title: event.title,
          startsAt: new Date(event.starts_at),
          endsAt: new Date(event.ends_at),
          positionLabel: positionText(a.position),
        })),
    );
    const prefs = {
      ...recipient.prefs,
      escalas: canReceive(recipient, "digest"),
      lembretes: canReceive(recipient, "reminder"),
    };
    const digest = digestFor(added, removed, serving, prefs, now);
    if (!digest) continue;
    const kind = digestKind(digest);
    const rendered = renderEmail({ kind, name: firstName(recipient.name), digest }, { appUrl, now });
    emails.push(outboxEmail(recipient, dedupeKey.digest(recipient.personId, today), rendered, kind));
  }

  const queued = await enqueue(emails);
  const { error } = await admin
    .from("people")
    .update({ last_digest_at: now.toISOString() })
    .in("id", ids);
  if (error) throw new Error(`Digest: ${error.message}`);
  return queued;
}

/**
 * The leaders' summary (Step 6.3), two days before each celebration: for
 * every ministry with positions, each of its leaders (Ativo, Resumo para
 * líderes on) gets what their ministry still misses, when something does
 * (`leaderSummaryFor`: nothing for a draft no one touched).
 */
export async function enqueueLeaderSummaries(now: Date, appUrl: string): Promise<number> {
  const admin = createAdminClient();
  if (!admin) return 0;
  const day = addLocalDays(localDayKey(now), 2);
  const from = atLocalDateTime(day, "00:00") ?? now;
  const to = atLocalDateTime(addLocalDays(day, 1), "00:00") ?? now;
  const [events, ministries, recipients] = await Promise.all([
    admin
      .from("events")
      .select(
        "id, title, starts_at, status, program_published_at, program_edited_at, category:event_categories!inner(is_worship), items:program_items(id, position, title, needed_position_id), assignments(program_item_id, position_id, status, person:people(name))",
      )
      .eq("category.is_worship", true)
      .is("proposed_at", null)
      .gte("starts_at", from.toISOString())
      .lt("starts_at", to.toISOString()),
    admin.from("ministries").select("id, name, positions(id), leaders:ministry_members(person_id, is_leader)"),
    loadRecipients(admin),
  ]);
  if (events.error) throw new Error(`Summaries: ${events.error.message}`);
  if (ministries.error) throw new Error(`Summaries: ${ministries.error.message}`);

  const emails: OutboxEmail[] = [];
  for (const event of events.data) {
    for (const ministry of ministries.data) {
      if (ministry.positions.length === 0) continue;
      const summary = leaderSummaryFor(
        new Set(ministry.positions.map((p) => p.id)),
        {
          status: event.status,
          published: event.program_published_at !== null,
          touched: event.program_edited_at !== null,
        },
        event.items.map((item) => ({
          id: item.id,
          position: item.position,
          title: item.title,
          neededPositionId: item.needed_position_id,
        })),
        event.assignments.map((a) => ({
          itemId: a.program_item_id,
          positionId: a.position_id,
          personName: a.person.name,
          status: a.status,
        })),
      );
      if (!summary) continue;
      for (const leader of ministry.leaders.filter((m) => m.is_leader)) {
        const recipient = recipients.get(leader.person_id);
        if (!recipient || !canReceive(recipient, "leader_summary")) continue;
        const rendered = renderEmail(
          {
            kind: "leader_summary",
            name: firstName(recipient.name),
            ministry: ministry.name,
            event: { id: event.id, title: event.title, startsAt: new Date(event.starts_at) },
            summary,
          },
          { appUrl, now },
        );
        emails.push(
          outboxEmail(recipient, dedupeKey.summary(recipient.personId, ministry.id, event.id), rendered, "leader_summary"),
        );
      }
    }
  }
  return enqueue(emails);
}

/**
 * "Também enviar por e-mail" (Step 6.4): one email to each person an aviso
 * reaches who allows avisos by email (Membros: every member; Direcionado:
 * its ministries' and groups' people, its events' teams and its people),
 * then `emailed_at`, so it is never emailed twice. Only a live manual aviso
 * marked to send, not yet sent; Público never (no address list).
 */
export async function emailAnnouncement(id: string, now: Date, appUrl: string): Promise<number> {
  const admin = createAdminClient();
  if (!admin) return 0;
  const { data: aviso, error } = await admin
    .from("announcements")
    .select("id, title, body, audience, source, send_email, emailed_at, publish_at, expires_at, hidden_at, targets:announcement_targets(ministry_id, event_id, person_id)")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Aviso email: ${error.message}`);
  if (
    !aviso ||
    aviso.source !== "manual" ||
    !aviso.send_email ||
    aviso.emailed_at ||
    aviso.audience === "public" ||
    aviso.hidden_at ||
    new Date(aviso.publish_at) > now ||
    (aviso.expires_at && new Date(aviso.expires_at) <= now)
  ) {
    return 0;
  }

  const recipients = await loadRecipients(admin);
  let reached: Set<string>;
  if (aviso.audience === "members") {
    reached = new Set(recipients.keys());
  } else {
    const ministryIds = aviso.targets.flatMap((t) => (t.ministry_id ? [t.ministry_id] : []));
    const eventIds = aviso.targets.flatMap((t) => (t.event_id ? [t.event_id] : []));
    const none = Promise.resolve({ data: [] as { person_id: string }[], error: null });
    const [members, positions, assigned, guests] = await Promise.all([
      ministryIds.length ? admin.from("ministry_members").select("person_id").in("ministry_id", ministryIds) : none,
      ministryIds.length
        ? admin.from("person_positions").select("person_id, position:positions!inner(ministry_id)").in("position.ministry_id", ministryIds)
        : none,
      eventIds.length ? admin.from("assignments").select("person_id").in("event_id", eventIds) : none,
      eventIds.length ? admin.from("event_guests").select("person_id").in("event_id", eventIds) : none,
    ]);
    for (const result of [members, positions, assigned, guests]) {
      if (result.error) throw new Error(`Aviso email: ${result.error.message}`);
    }
    reached = new Set([
      ...aviso.targets.flatMap((t) => (t.person_id ? [t.person_id] : [])),
      ...[members, positions, assigned, guests].flatMap((result) =>
        (result.data ?? []).map((row: { person_id: string }) => row.person_id),
      ),
    ]);
  }

  const emails: OutboxEmail[] = [];
  for (const personId of reached) {
    const recipient = recipients.get(personId);
    if (!recipient || !canReceive(recipient, "announcement")) continue;
    const rendered = renderEmail(
      { kind: "announcement", name: firstName(recipient.name), title: aviso.title, body: aviso.body },
      { appUrl, now },
    );
    emails.push(outboxEmail(recipient, dedupeKey.announcement(personId, aviso.id), rendered, "announcement"));
  }
  const queued = await enqueue(emails);
  const marked = await admin
    .from("announcements")
    .update({ emailed_at: now.toISOString() })
    .eq("id", aviso.id);
  if (marked.error) throw new Error(`Aviso email: ${marked.error.message}`);
  return queued;
}

/** The daily job's part of avisos by email: scheduled ones whose time has come (Step 6.3). */
export async function enqueueScheduledAnnouncements(now: Date, appUrl: string): Promise<number> {
  const admin = createAdminClient();
  if (!admin) return 0;
  const { data, error } = await admin
    .from("announcements")
    .select("id")
    .eq("source", "manual")
    .eq("send_email", true)
    .is("emailed_at", null)
    .is("hidden_at", null)
    .lte("publish_at", now.toISOString());
  if (error) throw new Error(`Scheduled avisos: ${error.message}`);
  let queued = 0;
  for (const { id } of data) queued += await emailAnnouncement(id, now, appUrl);
  return queued;
}

/** One change of one event, as the urgent emails need it (read before a delete). */
export type UrgentChange = {
  eventId: string;
  kind: SystemKind;
  change: SystemChange;
  team: { personId: string; status: AssignmentStatus }[];
};

/**
 * The events' state now, with each one's team, for the urgent emails:
 * `kind` per event, and the times and place before the change (`before`;
 * none = as now, e.g. for a cancel or before a delete).
 */
export async function loadUrgentChanges(
  changes: readonly {
    eventId: string;
    kind: SystemKind;
    before?: { startsAt: Date; endsAt: Date; locationId: string | null };
  }[],
): Promise<UrgentChange[]> {
  const admin = createAdminClient();
  if (!admin || changes.length === 0) return [];
  const [events, locations] = await Promise.all([
    admin
      .from("events")
      .select("id, title, starts_at, ends_at, location_id, cancel_reason, fixed_schedule_id, category:event_categories(is_worship), assignments(person_id, status)")
      .in("id", changes.map((c) => c.eventId)),
    admin.from("locations").select("id, name"),
  ]);
  if (events.error) throw new Error(`Urgent: ${events.error.message}`);
  if (locations.error) throw new Error(`Urgent: ${locations.error.message}`);
  const place = (id: string | null) => (id ? (locations.data.find((l) => l.id === id)?.name ?? null) : null);

  return changes.flatMap((c) => {
    const event = events.data.find((e) => e.id === c.eventId);
    if (!event) return [];
    const startsAt = new Date(event.starts_at);
    const endsAt = new Date(event.ends_at);
    return [
      {
        eventId: event.id,
        kind: c.kind,
        change: {
          title: event.title,
          isWorship: event.category.is_worship,
          fixed: event.fixed_schedule_id !== null,
          startsAt,
          endsAt,
          location: place(event.location_id),
          oldStartsAt: c.before?.startsAt ?? startsAt,
          oldEndsAt: c.before?.endsAt ?? endsAt,
          oldLocation: c.before ? place(c.before.locationId) : place(event.location_id),
          reason: event.cancel_reason,
          by: null,
        },
        team: event.assignments.map((a) => ({ personId: a.person_id, status: a.status })),
      },
    ];
  });
}

/**
 * The emails that can't wait (Step 6.4): each person serving in a changed
 * event (an escala not declined) that starts within 72 hours, with Mudanças
 * urgentes on, once per event, kind and minute.
 */
export async function enqueueUrgent(changes: readonly UrgentChange[], now: Date, appUrl: string): Promise<number> {
  const admin = createAdminClient();
  if (!admin || changes.length === 0) return 0;
  const recipients = await loadRecipients(admin);
  const emails: OutboxEmail[] = [];
  for (const { eventId, kind, change, team } of changes) {
    for (const [personId, own] of Map.groupBy(team, (member) => member.personId)) {
      const recipient = recipients.get(personId);
      if (!recipient || !canReceive(recipient, "urgent")) continue;
      if (!urgentFor(change, own.map((a) => a.status), now)) continue;
      const rendered = renderEmail(
        { kind: "urgent", name: firstName(recipient.name), systemKind: kind, change },
        { appUrl, now },
      );
      emails.push(outboxEmail(recipient, dedupeKey.urgent(personId, eventId, kind, now), rendered, "urgent"));
    }
  }
  return enqueue(emails);
}
