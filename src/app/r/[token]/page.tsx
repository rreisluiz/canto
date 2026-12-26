import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { AnswerByLink, type LinkFacts } from "@/components/public/AnswerByLink";
import { dayParts, LinkButton } from "@/components/kit";
import { Loading } from "@/components/Loading";
import { Logo } from "@/components/Logo";
import { formatDateLong, formatTime, toLocal } from "@/lib/domain/time";
import { loadAnswerLink } from "@/lib/queries/answer-link";
import { t } from "@/i18n/pt-BR";

const copy = t.answerLink;
type Props = PageProps<"/r/[token]">;

export const metadata: Metadata = {
  title: `${copy.pageTitle} · ${t.app.name}`,
  description: copy.pageDescription,
  robots: { index: false, follow: false },
  // The token never travels to another site.
  referrer: "no-referrer",
};

// The link a leader sends by WhatsApp: one person's part in one day, two
// buttons, no login. It works until the day of the event.
export default function AnswerPage({ params }: Props) {
  return (
    <div className="mx-auto flex w-full max-w-[520px] flex-1 flex-col px-5 pt-5 pb-10 sm:pt-10">
      <header className="mb-8">
        <Link href="/epopeia" className="inline-block rounded-md">
          <Logo />
        </Link>
      </header>
      <main className="animate-page-in">
        <Suspense fallback={<Loading />}>
          <Answer params={params} />
        </Suspense>
      </main>
    </div>
  );
}

function Ended({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <h1 className="text-title font-extrabold">{title}</h1>
      <div className="mt-4 flex flex-col gap-4">{children}</div>
      <div className="mt-7 flex flex-col gap-3">
        <LinkButton href="/epopeia" variant="default">
          {copy.seeCommunity}
        </LinkButton>
        <LinkButton href="/entrar">{copy.enter}</LinkButton>
      </div>
    </>
  );
}

async function Answer({ params }: Pick<Props, "params">) {
  await connection();
  const { token } = await params;
  const link = await loadAnswerLink(token);
  if (!link)
    return (
      <Ended title={copy.unknownTitle}>
        <p>{copy.unknown}</p>
      </Ended>
    );
  const day = formatDateLong(link.startsAt);
  const leader = link.leader ?? copy.leaderOf(link.ministry);
  if (link.state === "expired")
    return (
      <Ended title={copy.expiredTitle}>
        <p>{copy.expired(day)}</p>
        <p>{copy.expiredHelp(leader)}</p>
      </Ended>
    );
  if (link.state === "cancelled" || link.state === "gone")
    return (
      <Ended title={link.state === "cancelled" ? copy.cancelledTitle : copy.goneTitle}>
        <p>{link.state === "cancelled" ? copy.cancelled(link.title, day) : copy.gone(day)}</p>
        <p>{copy.expiredHelp(leader)}</p>
      </Ended>
    );

  const facts: LinkFacts = {
    dayNumber: toLocal(link.startsAt).getDate(),
    dayCaption: `${dayParts.weekday(link.startsAt)}, ${dayParts.monthLong(link.startsAt)}`,
    day,
    rows: [
      { label: copy.when, value: day.charAt(0).toUpperCase() + day.slice(1) },
      {
        label: copy.job,
        value: copy.jobIn([...new Set(link.jobs.map((job) => job.position))].join(", "), link.ministry),
      },
      { label: copy.time, value: formatTime(link.jobs[0]?.startsAt ?? link.startsAt) },
      ...(link.location ? [{ label: copy.where, value: link.location }] : []),
    ],
  };
  return (
    <AnswerByLink
      token={token}
      firstName={link.firstName}
      leader={link.leader}
      ministry={link.ministry}
      state={link.state}
      note={link.note}
      facts={facts}
      programHref={link.publicProgram ? `/agenda/${link.eventId}` : null}
    />
  );
}
