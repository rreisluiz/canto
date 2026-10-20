import "server-only";
import { after } from "next/server";
import { appUrl } from "@/lib/queries/share";
import { emailAnnouncement, enqueueUrgent, loadUrgentChanges, type UrgentChange } from "./jobs";
import { outboxReady, sendPending } from "./outbox";

// Emails that go right after an action (Step 6.4), inside `after()`: the
// response (often a redirect) leaves first and the person never waits for
// Gmail. Read the request's address now: it is gone by then.

/** After the response: queue what `work` builds, then send what is due. */
export async function later(work: (now: Date, url: string) => Promise<number>): Promise<void> {
  if (!outboxReady()) return;
  const url = await appUrl();
  after(async () => {
    try {
      const now = new Date();
      if ((await work(now, url)) > 0) await sendPending(50, now);
    } catch (error) {
      console.error(`[email] ${error instanceof Error ? error.message : String(error)}`);
    }
  });
}

/**
 * Events that were changed (rescheduled, moved, cancelled, reactivated):
 * their people serving within 72 hours get an email. `before` = the times
 * and place before the change.
 */
export function notifyEventChanges(
  changes: Parameters<typeof loadUrgentChanges>[0],
): Promise<void> {
  if (changes.length === 0) return Promise.resolve();
  return later(async (now, url) => enqueueUrgent(await loadUrgentChanges(changes), now, url));
}

/**
 * Before deleting events: who serves in them, read while they exist; the
 * emails go after the response, once they are gone.
 */
export async function prepareDeletedEvents(eventIds: readonly string[]): Promise<UrgentChange[]> {
  if (!outboxReady()) return [];
  return loadUrgentChanges(eventIds.map((eventId) => ({ eventId, kind: "deleted" as const })));
}

export function notifyDeletedEvents(prepared: readonly UrgentChange[]): Promise<void> {
  if (prepared.length === 0) return Promise.resolve();
  return later((now, url) => enqueueUrgent(prepared, now, url));
}

/** An aviso marked "Também enviar por e-mail", published now: email it once. */
export function notifyAnnouncement(id: string): Promise<void> {
  return later((now, url) => emailAnnouncement(id, now, url));
}
