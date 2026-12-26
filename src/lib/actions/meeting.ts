"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { getAccess } from "@/lib/auth";
import { isLocalDate } from "@/lib/domain/time";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";

// Pauta, ata and decisões. Each one is one small write; RLS decides who
// (can_view_topics, can_write_minutes) and a closed ata refuses them all.
type Answer = Promise<string | null>;
const id = z.uuid();

/** Ends a write: what to say when it failed or reached no row, else null. */
function ended(result: { error: unknown; data?: unknown[] | null }): string | null {
  if (result.error || (result.data && result.data.length === 0)) return t.kit.notAllowed;
  refresh();
  return null;
}

/** Turns an event into a meeting: pauta, ata and decisões. */
export async function openMeeting(eventId: string): Answer {
  const access = await getAccess();
  const supabase = await createClient();
  return ended(
    await supabase
      .from("meeting_records")
      .insert({ event_id: id.parse(eventId), secretary_id: access.personId }),
  );
}

export async function addTopic(eventId: string, title: string, position: number): Answer {
  const words = title.trim().slice(0, 200);
  if (!words) return t.meeting.writeTopic;
  const access = await getAccess();
  const supabase = await createClient();
  return ended(
    await supabase
      .from("meeting_topics")
      .insert({ event_id: id.parse(eventId), title: words, position, added_by: access.personId }),
  );
}

export async function setTopic(topicId: string, patch: { title?: string; done?: boolean }): Answer {
  const change = z
    .object({ title: z.string().trim().min(1).max(200).optional(), done: z.boolean().optional() })
    .parse(patch);
  const supabase = await createClient();
  return ended(
    await supabase.from("meeting_topics").update(change).eq("id", id.parse(topicId)).select("id"),
  );
}

export async function deleteTopic(topicId: string): Answer {
  const supabase = await createClient();
  return ended(
    await supabase.from("meeting_topics").delete().eq("id", id.parse(topicId)).select("id"),
  );
}

/** The pauta in its new order. */
export async function orderTopics(topicIds: string[]): Answer {
  const ids = z.array(id).max(200).parse(topicIds);
  const supabase = await createClient();
  const results = await Promise.all(
    ids.map((topicId, position) =>
      supabase.from("meeting_topics").update({ position }).eq("id", topicId).select("id"),
    ),
  );
  return ended(results.find((r) => r.error || r.data?.length === 0) ?? results[0] ?? { error: null });
}

const recordPatch = z.object({
  secretary_id: id.nullable().optional(),
  body: z.string().max(20000).optional(),
  open_to_leaders: z.boolean().optional(),
});

/** Who writes the ata, its text, and whether the leaders read it. */
export async function setMeeting(
  eventId: string,
  patch: { secretaryId?: string | null; body?: string; openToLeaders?: boolean },
): Answer {
  const change = recordPatch.parse({
    secretary_id: patch.secretaryId,
    body: patch.body,
    open_to_leaders: patch.openToLeaders,
  });
  const supabase = await createClient();
  return ended(
    await supabase
      .from("meeting_records")
      .update(change)
      .eq("event_id", id.parse(eventId))
      .select("event_id"),
  );
}

/** "Começar a ata": the guests start as the participants. */
export async function startMinutes(eventId: string): Answer {
  const event = id.parse(eventId);
  const supabase = await createClient();
  const started = await supabase
    .from("meeting_records")
    .update({ started_at: new Date().toISOString() })
    .eq("event_id", event)
    .is("started_at", null)
    .select("event_id");
  if (started.error || started.data.length === 0) return ended(started);
  const guests = await supabase.from("event_guests").select("person_id").eq("event_id", event);
  if (guests.data && guests.data.length > 0) {
    await supabase
      .from("meeting_participants")
      .insert(guests.data.map(({ person_id }) => ({ event_id: event, person_id })));
  }
  return ended(started);
}

/** "Encerrar ata": from here on the text never changes, only gains adendos. */
export async function closeMinutes(eventId: string): Answer {
  const supabase = await createClient();
  return ended(
    await supabase
      .from("meeting_records")
      .update({ closed_at: new Date().toISOString() })
      .eq("event_id", id.parse(eventId))
      .is("closed_at", null)
      .select("event_id"),
  );
}

/** Who took part. */
export async function setParticipants(eventId: string, personIds: string[]): Answer {
  const event = id.parse(eventId);
  const wanted = z.array(id).max(200).parse(personIds);
  const supabase = await createClient();
  const now = await supabase.from("meeting_participants").select("person_id").eq("event_id", event);
  if (now.error) return t.kit.failed;
  const current = now.data.map((row) => row.person_id);
  const add = wanted.filter((one) => !current.includes(one));
  const remove = current.filter((one) => !wanted.includes(one));
  if (add.length > 0) {
    const added = await supabase
      .from("meeting_participants")
      .insert(add.map((person_id) => ({ event_id: event, person_id })));
    if (added.error) return ended(added);
  }
  if (remove.length > 0) {
    const removed = await supabase
      .from("meeting_participants")
      .delete()
      .eq("event_id", event)
      .in("person_id", remove)
      .select("person_id");
    return ended(removed);
  }
  return ended({ error: null });
}

/** Who is called to a private event (Convidados). */
export async function setGuests(eventId: string, personIds: string[]): Answer {
  const event = id.parse(eventId);
  const wanted = z.array(id).max(200).parse(personIds);
  const access = await getAccess();
  const supabase = await createClient();
  const now = await supabase.from("event_guests").select("person_id").eq("event_id", event);
  if (now.error) return t.kit.failed;
  const current = now.data.map((row) => row.person_id);
  const add = wanted.filter((one) => !current.includes(one));
  const remove = current.filter((one) => !wanted.includes(one));
  if (add.length > 0) {
    const added = await supabase
      .from("event_guests")
      .insert(add.map((person_id) => ({ event_id: event, person_id, added_by: access.personId })));
    if (added.error) return ended(added);
  }
  if (remove.length > 0) {
    return ended(
      await supabase
        .from("event_guests")
        .delete()
        .eq("event_id", event)
        .in("person_id", remove)
        .select("person_id"),
    );
  }
  return ended({ error: null });
}

const decision = z.object({
  id: id.nullable(),
  body: z.string().trim().min(1).max(500),
  responsibleId: id.nullable(),
  dueOn: z.string().refine(isLocalDate).nullable(),
});

/** "Registrar decisão": what was agreed, who does it and until when. */
export async function saveDecision(
  eventId: string,
  raw: z.input<typeof decision>,
  position: number,
): Answer {
  const parsed = decision.safeParse(raw);
  if (!parsed.success) return t.meeting.writeDecision;
  const input = parsed.data;
  const row = { body: input.body, responsible_id: input.responsibleId, due_on: input.dueOn };
  const supabase = await createClient();
  return ended(
    input.id
      ? await supabase.from("meeting_decisions").update(row).eq("id", input.id).select("id")
      : await supabase
          .from("meeting_decisions")
          .insert({ ...row, event_id: id.parse(eventId), position })
          .select("id"),
  );
}

export async function deleteDecision(decisionId: string): Answer {
  const supabase = await createClient();
  return ended(
    await supabase.from("meeting_decisions").delete().eq("id", id.parse(decisionId)).select("id"),
  );
}

/** What came up after the ata was closed. */
export async function addAddendum(eventId: string, body: string): Answer {
  const words = body.trim().slice(0, 2000);
  if (!words) return t.meeting.writeAddendum;
  const access = await getAccess();
  const supabase = await createClient();
  return ended(
    await supabase
      .from("meeting_addenda")
      .insert({ event_id: id.parse(eventId), body: words, author_id: access.personId }),
  );
}
