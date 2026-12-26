"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requirePerson } from "@/lib/auth";
import { firstName, joinNames } from "@/lib/domain/people";
import { formatDateLong } from "@/lib/domain/time";
import { buildWaMeUrl } from "@/lib/domain/whatsapp";
import { appUrl } from "@/lib/queries/share";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";

const input = z.object({ personId: z.uuid(), eventId: z.uuid(), ministryId: z.uuid() });

export type AskResult = { status: "ok"; url: string } | { status: "error"; message: string };

/**
 * "Pedir confirmação · Enviar": the person's own link for this event and
 * team (made once, then the same one), marked as sent, inside a WhatsApp
 * message. The database checks that I lead the team (`answer_link`). Nothing
 * is sent from here: WhatsApp opens and the leader presses send.
 */
export async function askConfirmation(raw: z.input<typeof input>): Promise<AskResult> {
  const failed: AskResult = { status: "error", message: t.confirmAsk.error };
  const parsed = input.safeParse(raw);
  if (!parsed.success) return failed;
  const { personId, eventId, ministryId } = parsed.data;
  await requirePerson();
  const supabase = await createClient();
  const [token, event, person] = await Promise.all([
    supabase.rpc("answer_link", { person: personId, event: eventId, ministry: ministryId, sent: true }),
    supabase
      .from("events")
      .select("starts_at, assignments(person_id, status, position:positions(name, ministry_id))")
      .eq("id", eventId)
      .maybeSingle(),
    supabase.from("people").select("name, phone").eq("id", personId).maybeSingle(),
  ]);
  if (token.error || !token.data || !event.data || !person.data) return failed;
  const jobs = event.data.assignments
    .filter(
      (a) =>
        a.person_id === personId && a.position.ministry_id === ministryId && a.status !== "declined",
    )
    .map((a) => a.position.name);
  const text = t.confirmAsk.message(
    firstName(person.data.name),
    joinNames([...new Set(jobs)]),
    formatDateLong(new Date(event.data.starts_at)),
    `${await appUrl()}/r/${token.data}`,
  );
  refresh();
  return {
    status: "ok",
    // No usable phone: WhatsApp asks which contact.
    url: buildWaMeUrl(person.data.phone, text) ?? `https://wa.me/?text=${encodeURIComponent(text)}`,
  };
}
