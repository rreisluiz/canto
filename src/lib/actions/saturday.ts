"use server";

import { z } from "zod";
import { getAccess } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";
import { refreshWithAgenda } from "@/lib/refresh";

// The day around the program: recados entre equipes and who coordinates.
// RLS decides who writes; a write that reaches no row says so.
type Answer = Promise<string | null>;

/** "Deixar recado": one sentence from my ministry to another. */
export async function leaveMessage(
  eventId: string,
  fromMinistryId: string,
  toMinistryId: string,
  body: string,
): Answer {
  const text = body.trim();
  if (!text) return t.saturday.messages.empty;
  const access = await getAccess();
  const supabase = await createClient();
  const { error } = await supabase.from("team_messages").insert({
    event_id: z.uuid().parse(eventId),
    from_ministry_id: z.uuid().parse(fromMinistryId),
    to_ministry_id: z.uuid().parse(toMinistryId),
    body: text.slice(0, 280),
    author_id: access.personId,
  });
  if (error) return t.kit.notAllowed;
  refreshWithAgenda();
  return null;
}

export async function deleteMessage(messageId: string): Answer {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("team_messages")
    .delete()
    .eq("id", z.uuid().parse(messageId))
    .select("id");
  if (error || data.length === 0) return t.kit.notAllowed;
  refreshWithAgenda();
  return null;
}

/** "Coordenação deste sábado": who changes the program's structure; null = any leader. */
export async function setCoordinator(eventId: string, personId: string | null): Answer {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("events")
    .update({ coordinator_id: personId === null ? null : z.uuid().parse(personId) })
    .eq("id", z.uuid().parse(eventId))
    .select("id");
  // Handing the day over can hide the row's edit right from me: no error is enough.
  if (error || data.length === 0) return t.kit.notAllowed;
  refreshWithAgenda();
  return null;
}
