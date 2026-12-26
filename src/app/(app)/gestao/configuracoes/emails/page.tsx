import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { CircleCheck, CircleX, Clock, KeyRound, Minus, type LucideIcon } from "lucide-react";
import { z } from "zod";
import { AdminGate } from "@/components/AdminGate";
import { CrumbLink } from "@/components/CrumbLink";
import { ResendEmailButton, SendTestEmailButton } from "@/components/EmailActions";
import { Empty, ErrorText, Mark, Notice, PageHead, Segments, type Tone } from "@/components/kit";
import { Loading } from "@/components/Loading";
import { RouteSheet } from "@/components/RouteSheet";
import { UsageBar } from "@/components/settings/UsageBar";
import { DAILY_EMAIL_CAP } from "@/lib/domain/notifications";
import { formatShortDate, formatTime, startOfLocalDay } from "@/lib/domain/time";
import { outboxReady } from "@/lib/email/outbox";
import { emailMode } from "@/lib/email/transport";
import type { Database } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";

type Props = PageProps<"/gestao/configuracoes/emails">;
type Status = Database["public"]["Enums"]["email_status"];

const copy = t.emailsPage;
const STATUSES: Status[] = ["pending", "sent", "failed"];
const look: Record<Status, { icon: LucideIcon; tone: Tone }> = {
  pending: { icon: Clock, tone: "warn" },
  sent: { icon: CircleCheck, tone: "ok" },
  failed: { icon: CircleX, tone: "danger" },
  skipped: { icon: Minus, tone: "soft" },
};

export const metadata: Metadata = { title: `${copy.title} · ${t.app.name}` };

function StatusMark({ status }: { status: Status }) {
  return (
    <Mark tone={look[status].tone} icon={look[status].icon}>
      {copy.statuses[status]}
    </Mark>
  );
}

// E-mails: today's count against the daily cap, the last 100 of the outbox
// by status, one opened as it arrives, and Reenviar on a failed one.
export default function EmailsPage({ searchParams }: Props) {
  return (
    <>
      <PageHead
        above={<CrumbLink href="/gestao/configuracoes">{t.nav.settings}</CrumbLink>}
        title={copy.title}
      />
      <Suspense fallback={<Loading />}>
        <AdminGate part="system">
          <Emails searchParams={searchParams} />
        </AdminGate>
      </Suspense>
    </>
  );
}

async function Emails({ searchParams }: Pick<Props, "searchParams">) {
  const params = await searchParams;
  const status = STATUSES.find((s) => s === params.status) ?? null;
  const openId =
    typeof params.email === "string" && z.uuid().safeParse(params.email).success ? params.email : null;
  const now = new Date();
  const supabase = await createClient();
  // RLS: the admin reads the outbox.
  let list = supabase
    .from("email_outbox")
    .select("id, created_at, sent_at, to_email, kind, subject, status, attempts, last_error, person:people(name)")
    .order("created_at", { ascending: false })
    .limit(100);
  if (status) list = list.eq("status", status);
  const [rows, today, opened] = await Promise.all([
    list,
    supabase
      .from("email_outbox")
      .select("id", { count: "exact", head: true })
      .eq("status", "sent")
      .gte("sent_at", startOfLocalDay(now).toISOString()),
    openId
      ? supabase
          .from("email_outbox")
          .select("id, to_email, subject, html, text, status, attempts, last_error, kind")
          .eq("id", openId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);
  for (const result of [rows, today, opened]) {
    if (result.error) throw new Error(`E-mails: ${result.error.message}`);
  }
  const href = (next: { status?: Status | null; email?: string | null }) => {
    const query = new URLSearchParams();
    const s = next.status === undefined ? status : next.status;
    if (s) query.set("status", s);
    if (next.email) query.set("email", next.email);
    const text = query.toString();
    return `/gestao/configuracoes/emails${text ? `?${text}` : ""}`;
  };
  const email = opened.data;
  const emailsList = rows.data ?? [];

  return (
    <div className="max-w-4xl">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <UsageBar
          label={copy.today(today.count ?? 0, DAILY_EMAIL_CAP)}
          percent={((today.count ?? 0) / DAILY_EMAIL_CAP) * 100}
        />
        <SendTestEmailButton />
      </div>
      <p className="mt-3 text-soft">{copy.mode[emailMode()]}</p>
      <p className="text-soft">{copy.intro}</p>
      {!outboxReady() && (
        <Notice tone="warn" icon={KeyRound} className="mt-4">
          {copy.noKey}
        </Notice>
      )}

      <Segments
        label={copy.filter}
        className="mt-8 mb-5"
        items={[
          { href: href({ status: null }), label: copy.all, active: status === null },
          ...STATUSES.map((s) => ({
            href: href({ status: s }),
            label: copy.statuses[s],
            active: status === s,
          })),
        ]}
      />
      {emailsList.length === 0 ? (
        <Empty>{copy.empty}</Empty>
      ) : (
        <ul className="border-b border-line">
          {emailsList.map((row) => (
            <li
              key={row.id}
              className="relative flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-line py-3 hover:bg-sunken/60"
            >
              <span className="tabular w-36 shrink-0 text-sm text-soft">
                {formatShortDate(new Date(row.created_at), now)}, {formatTime(new Date(row.created_at))}
              </span>
              <span className="min-w-0 grow basis-64">
                <Link
                  href={href({ email: row.id })}
                  scroll={false}
                  className="font-bold after:absolute after:inset-0"
                >
                  {row.subject}
                </Link>
                <span className="block text-sm text-soft">
                  {copy.toWhom(row.person?.name ?? row.to_email, copy.kinds[row.kind])}
                </span>
                {row.last_error && (
                  <span className="block text-sm text-danger">{row.last_error}</span>
                )}
              </span>
              <StatusMark status={row.status} />
              {row.status === "failed" && (
                <span className="relative z-1">
                  <ResendEmailButton id={row.id} />
                </span>
              )}
            </li>
          ))}
        </ul>
      )}

      {email && (
        <RouteSheet title={email.subject} backHref={href({ email: null })}>
          <div className="flex flex-col gap-4">
            <p className="break-all text-soft">{email.to_email}</p>
            <p className="flex flex-wrap items-center gap-x-4">
              <StatusMark status={email.status} />
              <span className="text-sm text-soft">{copy.attempts(email.attempts)}</span>
            </p>
            {email.last_error && <ErrorText>{email.last_error}</ErrorText>}
            {email.status === "failed" && <ResendEmailButton id={email.id} />}
            <h3 className="font-extrabold">{copy.html}</h3>
            {/* The email as it arrives; sandboxed: no script, no form, no link opens here. */}
            <iframe
              title={copy.html}
              sandbox=""
              srcDoc={email.html}
              className="h-[520px] w-full rounded-md border border-line bg-white"
            />
            <h3 className="font-extrabold">{copy.text}</h3>
            <pre className="max-h-72 overflow-auto rounded-md bg-sunken p-4 font-sans text-sm whitespace-pre-wrap">
              {email.text}
            </pre>
          </div>
        </RouteSheet>
      )}
    </div>
  );
}
