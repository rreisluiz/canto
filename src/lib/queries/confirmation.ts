import "server-only";
import type { AskEvent } from "@/components/AskConfirmation";
import { publishedAgo } from "@/lib/domain/announcements";
import type { ScheduleData } from "@/lib/queries/schedule";
import { createClient } from "@/lib/supabase/server";

/**
 * What "Pedir confirmação" needs for one team: its people on each coming
 * day, who has a phone, and when each link was last sent (RLS: only its
 * leaders and the admins read the links).
 */
export async function loadAskEvents(
  data: ScheduleData,
  ministryId: string,
  now: Date,
): Promise<AskEvent[]> {
  const events = data.events.filter((e) => e.status === "scheduled" && e.endsAt > now);
  const own = data.assignments.filter((a) => a.ministryId === ministryId);
  const ids = [...new Set(own.map((a) => a.personId))];
  if (events.length === 0) return [];
  const supabase = await createClient();
  const [links, phones] = await Promise.all([
    supabase
      .from("answer_links")
      .select("person_id, event_id, sent_at")
      .eq("ministry_id", ministryId)
      .in("event_id", events.map((e) => e.id)),
    ids.length > 0
      ? supabase.from("people").select("id, phone").in("id", ids)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (links.error) throw new Error(`Links: ${links.error.message}`);
  if (phones.error) throw new Error(`Phones: ${phones.error.message}`);
  const names = new Map(
    data.ministries.flatMap((m) => m.positions.map((p) => [p.id, p.name] as const)),
  );
  const withPhone = new Set(phones.data.filter((p) => p.phone?.trim()).map((p) => p.id));

  return events.map((event) => ({
    id: event.id,
    title: event.title,
    startsAt: event.startsAt,
    people: [...Map.groupBy(own.filter((a) => a.eventId === event.id), (a) => a.personId)].map(
      ([personId, rows]) => {
        const sent = links.data.find(
          (l) => l.person_id === personId && l.event_id === event.id,
        )?.sent_at;
        return {
          personId,
          name: rows[0].personName,
          photo: rows[0].personPhoto,
          jobs: [...new Set(rows.map((a) => names.get(a.positionId) ?? ""))],
          status: rows.some((a) => a.status === "pending") ? "pending" : rows[0].status,
          hasPhone: withPhone.has(personId),
          sent: sent ? publishedAgo(new Date(sent), now) : null,
        };
      },
    ),
  }));
}
