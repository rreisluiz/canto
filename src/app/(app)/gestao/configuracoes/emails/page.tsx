import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { CircleAlert, CircleCheck, CircleX, Clock, Minus, X, type LucideIcon } from "lucide-react";
import { z } from "zod";
import { BackLink } from "@/components/BackLink";
import { ResendEmailButton, SendTestEmailButton } from "@/components/EmailActions";
import { Loading } from "@/components/Loading";
import { RestrictedNotice } from "@/components/RestrictedNotice";
import { SegmentedLinks } from "@/components/SegmentedLinks";
import { getAccess } from "@/lib/auth";
import { canConfigure } from "@/lib/domain/access";
import { DAILY_EMAIL_CAP } from "@/lib/domain/notifications";
import { formatShortDate, formatTime, startOfLocalDay } from "@/lib/domain/time";
import { outboxReady } from "@/lib/email/outbox";
import { emailMode } from "@/lib/email/transport";
import type { Database } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.emailsPage.title} · ${t.app.name}` };

const copy = t.emailsPage;
type Status = Database["public"]["Enums"]["email_status"];
const STATUSES: Status[] = ["pending", "sent", "failed"];
const statusLook: Record<Status, { icon: LucideIcon; className: string }> = {
  pending: { icon: Clock, className: "bg-warn-tint text-warn" },
  sent: { icon: CircleCheck, className: "bg-ok-tint text-ok" },
  failed: { icon: CircleX, className: "bg-danger-tint text-danger" },
  skipped: { icon: Minus, className: "bg-sunken text-soft" },
};

function StatusChip({ status }: { status: Status }) {
  const { icon: Icon, className } = statusLook[status];
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-sm px-2 py-0.5 text-xs  font-medium",
        className,
      )}
    >
      <Icon aria-hidden className="size-3.5" />
      {copy.statuses[status]}
    </span>
  );
}

// Admin · E-mails (Step 6.6): the last 100 emails of the outbox (time,
// person, kind, subject, status, error), a filter by status, one opened
// with its HTML and text as sent, "Reenviar" on a failed one, "Enviar
// e-mail de teste para mim", and today's count against the 400 a day.
export default function EmailsPage({ searchParams }: PageProps<"/gestao/configuracoes/emails">) {
  return (
    <>
      <BackLink fallbackHref="/gestao/configuracoes" />
      <h1 className="text-title font-extrabold tracking-tight">{copy.title}</h1>
      <Suspense fallback={<Loading />}>
        <Emails searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Emails({
  searchParams,
}: Pick<PageProps<"/gestao/configuracoes/emails">, "searchParams">) {
  const [access, params] = await Promise.all([getAccess(), searchParams]);
  if (!access.canManage) return <RestrictedNotice title={t.gestao.restrictedLeaders} />;
  if (!canConfigure(access, "system")) return <RestrictedNotice title={t.gestao.restrictedSystem} />;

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
    <>
      <p className="-mt-2 max-w-2xl text-base text-soft">{copy.intro}</p>
      <div className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-1">
          <p className="tabular text-base font-medium">
            {copy.today(today.count ?? 0, DAILY_EMAIL_CAP)}
          </p>
          <p className="text-sm text-soft">{copy.mode[emailMode()]}</p>
          {!outboxReady() && (
            <p className="flex items-start gap-1.5 text-sm text-warn">
              <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
              {copy.noKey}
            </p>
          )}
        </div>
        <SendTestEmailButton />
      </div>

      <div className="w-full max-w-md">
        <SegmentedLinks
          label={copy.filter}
          items={[
            { href: href({ status: null }), label: copy.all, active: status === null },
            ...STATUSES.map((s) => ({ href: href({ status: s }), label: copy.statuses[s], active: status === s })),
          ]}
        />
      </div>

      <div className="flex flex-col gap-5 xl:grid xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] xl:items-start">
        {emailsList.length === 0 ? (
          <p className="rounded-lg border border-line bg-surface p-4 text-base text-soft">
            {copy.empty}
          </p>
        ) : (
          <ul className="stagger overflow-hidden rounded-lg border border-line bg-surface">
            {emailsList.map((row) => (
              <li key={row.id} className="border-line not-first:border-t">
                <Link
                  href={href({ email: row.id })}
                  aria-label={copy.open(row.subject)}
                  aria-current={row.id === openId ? "true" : undefined}
                  className={cn(
                    "flex flex-col gap-1 px-4 py-3 hover:bg-sunken focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold",
                    row.id === openId && "bg-sunken",
                  )}
                >
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-soft">
                    <span className="tabular">
                      {formatShortDate(new Date(row.created_at), now)}, {formatTime(new Date(row.created_at))}
                    </span>
                    <span>· {copy.kinds[row.kind]}</span>
                    <span className="min-w-0 truncate">· {row.person?.name ?? row.to_email}</span>
                  </span>
                  <span className="flex items-start justify-between gap-3">
                    <span className="min-w-0 text-base font-medium">{row.subject}</span>
                    <StatusChip status={row.status} />
                  </span>
                  {row.last_error && (
                    <span className="text-xs text-danger">
                      {copy.attempts(row.attempts)} · {row.last_error}
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}

        {email && (
          <section
            aria-labelledby="email-aberto"
            className="flex animate-fade-down flex-col gap-3 rounded-lg border border-line bg-surface p-4 xl:sticky xl:top-20"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 flex-col gap-1">
                <p className="text-xs font-medium text-soft">{copy.detail}</p>
                <h2 id="email-aberto" className="text-section font-extrabold tracking-tight">
                  {email.subject}
                </h2>
                <p className="text-sm break-all text-soft">{email.to_email}</p>
              </div>
              <Link
                href={href({ email: null })}
                aria-label={copy.close}
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-soft hover:bg-sunken hover:text-ink focus-visible:outline-3 focus-visible:outline-gold"
              >
                <X aria-hidden className="size-5" />
              </Link>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusChip status={email.status} />
              <span className="text-xs text-soft">{copy.attempts(email.attempts)}</span>
            </div>
            {email.last_error && <p className="text-sm text-danger">{email.last_error}</p>}
            {email.status === "failed" && <ResendEmailButton id={email.id} />}
            <h3 className="text-sm font-medium">{copy.html}</h3>
            {/* The email as it arrives; sandboxed: no script, no form, no link opens here. */}
            <iframe
              title={copy.html}
              sandbox=""
              srcDoc={email.html}
              className="h-[480px] w-full rounded-md border border-line bg-surface"
            />
            <h3 className="text-sm font-medium">{copy.text}</h3>
            <pre className="max-h-72 overflow-auto rounded-md bg-sunken p-3 text-xs whitespace-pre-wrap">
              {email.text}
            </pre>
          </section>
        )}
      </div>
    </>
  );
}
