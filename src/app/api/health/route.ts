import { NextResponse, type NextRequest } from "next/server";
import {
  enqueueDigests,
  enqueueLeaderSummaries,
  enqueueScheduledAnnouncements,
} from "@/lib/email/jobs";
import { outboxReady, sendPending, type SendReport } from "@/lib/email/outbox";
import { appUrlFrom } from "@/lib/queries/share";
import { removeOrphanFiles } from "@/lib/storage/sweep";
import { createPublicClient } from "@/lib/supabase/public";

// The daily Vercel cron (vercel.json, 11:00 UTC = 08:00 in São Paulo; Hobby
// crons fire within the hour). Vercel sends `Authorization: Bearer
// ${CRON_SECRET}` by itself when the env var is set. In order, each task in
// its own try/catch, so one failure doesn't stop the others:
// 1. ensure_fixed_events(): a celebration on every Saturday through 31 Dec
//    of next year (Slice 3); its query also keeps the free Supabase
//    project from pausing after 7 idle days.
// 2. the morning digests (new and removed escalas, "Amanhã você serve");
// 3. the leaders' summaries for celebrations two days ahead;
// 4. avisos marked "Também enviar por e-mail" whose time has come;
// 5. sending what is due, within the 400-a-day budget;
// 6. removing files no attachment points to any more (Slice 7).
// Emails and files need SUPABASE_SECRET_KEY; without it 2–6 do nothing.
export async function GET(request: NextRequest) {
  // Read the request before anything else: with cacheComponents, a GET
  // handler that never touches the request is prerendered at build time,
  // and a 401 saved then would be served forever.
  const authorization = request.headers.get("authorization");
  const secret = process.env.CRON_SECRET;
  // No secret means nobody passes (otherwise "Bearer undefined" would).
  if (!secret || authorization !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const now = new Date();
  const appUrl = appUrlFrom(request.headers);
  const errors: string[] = [];
  const step = async <T,>(name: string, run: () => Promise<T>, fallback: T): Promise<T> => {
    try {
      const value = await run();
      console.log(`[cron] ${name}: ${JSON.stringify(value)}`);
      return value;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`[cron] ${name} failed: ${message}`);
      errors.push(`${name}: ${message}`);
      return fallback;
    }
  };

  // No secret key needed: the function is security definer, idempotent
  // and capped at next year, so anyone calling it only creates what the
  // schedule would anyway. The CRON_SECRET check above is what guards it.
  const created = await step(
    "fixed celebrations",
    async () => {
      const { data, error } = await createPublicClient().rpc("ensure_fixed_events");
      if (error) throw new Error(error.message);
      return data;
    },
    0,
  );
  const emails = {
    digest: await step("digests", () => enqueueDigests(now, appUrl), 0),
    leader_summary: await step("leader summaries", () => enqueueLeaderSummaries(now, appUrl), 0),
    announcement: await step("avisos", () => enqueueScheduledAnnouncements(now, appUrl), 0),
  };
  const empty: SendReport = { sent: 0, failed: 0, retrying: 0, leftForTomorrow: 0 };
  const sent = await step("send", () => sendPending(400, now), empty);
  const orphanFiles = await step("orphan files", () => removeOrphanFiles(now), 0);

  return NextResponse.json(
    { ok: errors.length === 0, created, emails, sent, orphanFiles, outbox: outboxReady(), errors },
    { status: errors.length === 0 ? 200 : 500 },
  );
}
