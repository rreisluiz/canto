import "server-only";
import { dailyBudget, type EmailKind } from "@/lib/domain/notifications";
import { startOfLocalDay } from "@/lib/domain/time";
import { createAdminClient } from "@/lib/supabase/admin";
import { deliver } from "./transport";

// The outbox (SPEC-6, "Reliability"): every email is written here first,
// then sent; a failure stays and is tried again (3 tries), and the daily
// cap is counted here. Only this server code writes it, with the secret
// key (src/lib/supabase/admin.ts), after the caller's own rights were
// checked (an action) or the cron secret (the daily job).

export type OutboxEmail = {
  personId: string | null;
  toEmail: string;
  kind: EmailKind;
  dedupeKey: string;
  subject: string;
  html: string;
  text: string;
  /** Default: now. */
  scheduledFor?: Date;
};

export type SendReport = { sent: number; failed: number; retrying: number; leftForTomorrow: number };

/** How many tries before an email is "failed" (the admin can Reenviar it). */
export const MAX_ATTEMPTS = 3;
const RETRY_AFTER_MS = 15 * 60 * 1000;

/** Whether this environment can write the outbox (the secret key is set). */
export function outboxReady(): boolean {
  return createAdminClient() !== null;
}

/**
 * Adds emails to the outbox; one whose `dedupeKey` is already there is left
 * alone (a second run of the same job adds nothing). Returns how many were
 * new. Without the secret key nothing is written (a warning in the log).
 */
export async function enqueue(emails: readonly OutboxEmail[]): Promise<number> {
  if (emails.length === 0) return 0;
  const admin = createAdminClient();
  if (!admin) {
    console.warn(`[email] ${emails.length} email(s) not queued: SUPABASE_SECRET_KEY is not set`);
    return 0;
  }
  const { data, error } = await admin
    .from("email_outbox")
    .upsert(
      emails.map((email) => ({
        person_id: email.personId,
        to_email: email.toEmail.toLowerCase(),
        kind: email.kind,
        dedupe_key: email.dedupeKey,
        subject: email.subject,
        html: email.html,
        text: email.text,
        scheduled_for: (email.scheduledFor ?? new Date()).toISOString(),
      })),
      { onConflict: "dedupe_key", ignoreDuplicates: true },
    )
    .select("id");
  if (error) throw new Error(`Outbox: ${error.message} (${error.code ?? "no code"}${error.details ? `: ${error.details}` : ""})`);
  return data.length;
}

/** Emails sent since 00:00 today in São Paulo (the 400 a day). */
export async function sentToday(now = new Date()): Promise<number> {
  const admin = createAdminClient();
  if (!admin) return 0;
  const { count, error } = await admin
    .from("email_outbox")
    .select("id", { count: "exact", head: true })
    .eq("status", "sent")
    .gte("sent_at", startOfLocalDay(now).toISOString());
  if (error) throw new Error(`Outbox: ${error.message}`);
  return count ?? 0;
}

/**
 * Sends what is due (pending, scheduled until this instant, oldest first:
 * also what the same run queued a moment ago), at most `limit` and never
 * past today's budget (`now`'s day; the rest waits for tomorrow's run). Each email is claimed before it is sent (its try count goes up
 * only if nobody else took it), so two runs at once never send it twice.
 * A failure waits 15 minutes and is tried again by a later run; after 3
 * tries it is "failed", with the error.
 */
export async function sendPending(limit = 100, now = new Date()): Promise<SendReport> {
  const report: SendReport = { sent: 0, failed: 0, retrying: 0, leftForTomorrow: 0 };
  const admin = createAdminClient();
  if (!admin) return report;

  const budget = dailyBudget(await sentToday(now));
  const { data: due, error } = await admin
    .from("email_outbox")
    .select("id, to_email, subject, html, text, attempts")
    .eq("status", "pending")
    .lte("scheduled_for", new Date().toISOString())
    .order("scheduled_for")
    .limit(Math.max(1, limit));
  if (error) throw new Error(`Outbox: ${error.message}`);

  for (const [i, email] of due.entries()) {
    if (i >= budget) {
      report.leftForTomorrow = due.length - i;
      break;
    }
    const claimed = await admin
      .from("email_outbox")
      .update({ attempts: email.attempts + 1 })
      .eq("id", email.id)
      .eq("status", "pending")
      .eq("attempts", email.attempts)
      .select("id");
    if (claimed.error || claimed.data.length === 0) continue;

    try {
      await deliver({ to: email.to_email, subject: email.subject, html: email.html, text: email.text });
      await admin
        .from("email_outbox")
        .update({ status: "sent", sent_at: new Date().toISOString(), last_error: null })
        .eq("id", email.id);
      report.sent++;
    } catch (failure) {
      const message = (failure instanceof Error ? failure.message : String(failure)).slice(0, 500);
      const done = email.attempts + 1 >= MAX_ATTEMPTS;
      const later = new Date(Date.now() + RETRY_AFTER_MS).toISOString();
      await admin
        .from("email_outbox")
        .update({
          status: done ? "failed" : "pending",
          last_error: message,
          ...(!done && { scheduled_for: later }),
        })
        .eq("id", email.id);
      if (done) report.failed++;
      else report.retrying++;
      console.error(`[email] ${email.to_email}: ${message}`);
    }
  }
  return report;
}
