"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { getAccess } from "@/lib/auth";
import { canConfigure } from "@/lib/domain/access";
import { renderEmail } from "@/lib/domain/emails";
import { dedupeKey } from "@/lib/domain/notifications";
import { firstName } from "@/lib/domain/people";
import { later } from "@/lib/email/notify";
import { enqueue, outboxReady } from "@/lib/email/outbox";
import { appUrl } from "@/lib/queries/share";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";

const copy = t.emailsPage;

/**
 * "Reenviar" (admin) on a failed email: back to the queue, with its tries
 * counted from zero, and sent right after the response. The admin is
 * checked with their own session before the secret key is used.
 */
export async function resendEmail(id: string): Promise<string | null> {
  if (!z.uuid().safeParse(id).success) return copy.error;
  const access = await getAccess();
  if (!canConfigure(access, "system")) return copy.notAllowed;
  const admin = createAdminClient();
  if (!admin) return copy.noKey;
  const { data, error } = await admin
    .from("email_outbox")
    .update({ status: "pending", attempts: 0, last_error: null, scheduled_for: new Date().toISOString() })
    .eq("id", id)
    .eq("status", "failed")
    .select("id");
  if (error || data.length === 0) return copy.error;
  await later(async () => 1);
  refresh();
  return null;
}

/** "Enviar e-mail de teste para mim" (admin): one test email to my own address, at once. */
export async function sendTestEmail(): Promise<string | null> {
  const access = await getAccess();
  if (!canConfigure(access, "system")) return copy.notAllowed;
  if (!outboxReady()) return copy.noKey;
  const supabase = await createClient();
  const { data: me, error } = await supabase
    .from("people")
    .select("name, email")
    .eq("id", access.personId)
    .single();
  if (error || !me.email) return copy.error;
  const now = new Date();
  const rendered = renderEmail({ kind: "test", name: firstName(me.name) }, { appUrl: await appUrl(), now });
  const queued = await enqueue([
    {
      personId: access.personId,
      toEmail: me.email,
      kind: "test",
      dedupeKey: dedupeKey.test(access.personId, now),
      ...rendered,
    },
  ]);
  if (queued === 0) return copy.error;
  await later(async () => 1);
  refresh();
  return null;
}
