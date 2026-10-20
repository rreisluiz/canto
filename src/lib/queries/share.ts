import "server-only";
import { headers } from "next/headers";
import type { TeamAssignment } from "@/lib/domain/types";
import {
  buildAssignmentMessage,
  buildWaMeUrl,
  buildWhatsAppText,
  type ShareEvent,
  type ShareItem,
} from "@/lib/domain/whatsapp";
import type { Celebration } from "@/lib/queries/celebration";
import { createClient } from "@/lib/supabase/server";

/** The app's address from a request's headers ("https://canto-epopeia.vercel.app"). */
export function appUrlFrom(list: Pick<Headers, "get">): string {
  const host = list.get("x-forwarded-host") ?? list.get("host") ?? "localhost:3000";
  const proto = list.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/** The app's address, from the host of this request (localhost in dev, the Vercel URL in prod): no env var. */
export async function appUrl(): Promise<string> {
  return appUrlFrom(await headers());
}

/** "Confirme no app: …": Minhas escalas on the host of this request. */
export async function confirmUrl(): Promise<string> {
  return `${await appUrl()}/minhas-escalas`;
}

/**
 * Person id → a `wa.me` link with their personal message ("Oi, Kadu! Você
 * está escalado(a) em …"), for everyone on the team with a usable phone
 * and something left to confirm. Phones are read only by leaders and admin
 * (RLS on `people`), so others get no links.
 */
export async function loadWaLinks(
  team: readonly TeamAssignment[],
  event: Pick<ShareEvent, "title" | "startsAt">,
  url: string,
): Promise<Record<string, string>> {
  const ids = [...new Set(team.map((a) => a.personId))];
  if (ids.length === 0) return {};
  const supabase = await createClient();
  const { data, error } = await supabase.from("people").select("id, phone").in("id", ids);
  if (error) throw new Error(`Phones: ${error.message}`);

  const byPerson = Map.groupBy(team, (a) => a.personId);
  const links: Record<string, string> = {};
  for (const { id, phone } of data) {
    const own = byPerson.get(id) ?? [];
    const message = own[0] && buildAssignmentMessage(own[0].personName, own, event, url);
    const link = message ? buildWaMeUrl(phone, message) : null;
    if (link) links[id] = link;
  }
  return links;
}

/** "Copiar p/ WhatsApp" text and the team's personal `wa.me` links. */
export type ShareData = { text: string; waLinks: Record<string, string> };

/**
 * What a leader shares about one event: the program as a WhatsApp message
 * (`buildWhatsAppText`) and each team member's `wa.me` link.
 */
export async function loadShareData(
  event: ShareEvent,
  items: readonly ShareItem[],
  team: readonly TeamAssignment[],
): Promise<ShareData> {
  const url = await confirmUrl();
  return {
    text: buildWhatsAppText(event, items, team, url),
    waLinks: await loadWaLinks(team, event, url),
  };
}

/** `loadShareData` for a celebration page: its Cronograma rows and team as shown. */
export function loadCelebrationShare(celebration: Celebration): Promise<ShareData> {
  const { event, items, team } = celebration;
  return loadShareData(
    {
      title: event.title,
      startsAt: event.startsAt,
      endsAt: event.endsAt,
      locationName: event.locationName,
      highlights: event.highlights,
    },
    items,
    team.flatMap((group) => group.people.flatMap((person) => person.assignments)),
  );
}
