"use client";

import { useId, useState } from "react";
import { CalendarPlus, Check, ListOrdered, Send } from "lucide-react";
import { ErrorText, Field, goldButton, LinkButton, Mark, onBandButton, textLink } from "@/components/kit";
import { useAction } from "@/components/useAction";
import { Button, buttonVariants } from "@/components/ui/button";
import { fieldClass } from "@/components/ui/input";
import { replyByLink } from "@/lib/actions/answer-link";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

const copy = t.answerLink;

export type LinkFacts = {
  dayNumber: number;
  dayCaption: string;
  /** "sábado, 31 de outubro" */
  day: string;
  rows: { label: string; value: string }[];
};

function Day({ facts, onBand }: { facts: LinkFacts; onBand: boolean }) {
  return (
    <>
      <p className={onBand ? "text-white" : "text-primary"}>
        <span className="dz block" style={{ "--s": 105, "--S": 128 } as React.CSSProperties}>
          {facts.dayNumber}
        </span>
        <span className={cn("mt-2 block font-bold", onBand && "text-gold-night")}>
          {facts.dayCaption}
        </span>
      </p>
      {onBand && <h2 className="mt-5 text-section font-extrabold">{copy.question}</h2>}
      <dl className="mt-5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2">
        {facts.rows.map((row) => (
          <div key={row.label} className="contents">
            <dt className={onBand ? "text-white/85" : "text-soft"}>{row.label}</dt>
            <dd className="font-bold">{row.value}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

/** The invitation, "Tudo bem" and "Até lá": one screen for each answer, and always a way to change it. */
export function AnswerByLink({
  token,
  firstName,
  leader,
  ministry,
  state,
  note,
  facts,
  programHref,
}: {
  token: string;
  firstName: string;
  leader: string | null;
  ministry: string;
  state: "pending" | "confirmed" | "declined";
  note: string | null;
  facts: LinkFacts;
  programHref: string | null;
}) {
  const id = useId();
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState(note ?? "");
  const { pending, error, run } = useAction();
  const reply = (answer: "confirmed" | "declined", why?: string) =>
    run(() => replyByLink({ token, answer, reason: why }), () => setAsking(false));
  const who = leader ? copy.leaderNamed(leader, ministry) : copy.leaderOf(ministry);

  if (state === "declined" && !asking)
    return (
      <>
        <h1 className="text-title font-extrabold">{copy.declinedTitle(firstName)}</h1>
        <p className="mt-4">{copy.declined(leader ?? copy.leaderOf(ministry), facts.day)}</p>
        {note ? (
          <blockquote className="mt-6 rounded-lg bg-sunken px-5 py-4">
            <p className="text-sm text-soft">{copy.yourNote}</p>
            <p>{note}</p>
          </blockquote>
        ) : (
          <form
            className="mt-6 flex flex-col gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              reply("declined", reason);
            }}
          >
            <Field label={copy.noteLabel} htmlFor={id} optional>
              <textarea
                id={id}
                rows={3}
                maxLength={280}
                placeholder={copy.notePlaceholder}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className={fieldClass}
              />
            </Field>
            <Button type="submit" disabled={pending || reason.trim() === ""}>
              <Send aria-hidden />
              {copy.sendNote}
            </Button>
          </form>
        )}
        <Button
          type="button"
          variant="outline"
          className="mt-3 w-full"
          disabled={pending}
          onClick={() => reply("confirmed")}
        >
          {copy.changedMind}
        </Button>
        {error && <ErrorText>{error}</ErrorText>}
      </>
    );

  if (state === "confirmed" && !asking)
    return (
      <>
        <Mark tone="ok">{t.kit.answers.confirmed}</Mark>
        <h1 className="mt-2 text-title font-extrabold">{copy.confirmedTitle(firstName)}</h1>
        <div className="mt-5 rounded-xl bg-papyrus px-6 py-6">
          <Day facts={facts} onBand={false} />
        </div>
        <div className="mt-7 flex flex-col gap-3">
          <a href={`/r/${token}/calendario`} className={buttonVariants()}>
            <CalendarPlus aria-hidden />
            {copy.addToCalendar}
          </a>
          {programHref && (
            <LinkButton href={programHref}>
              <ListOrdered aria-hidden />
              {copy.seeProgram}
            </LinkButton>
          )}
          <button
            type="button"
            className={cn(textLink, "self-center")}
            onClick={() => setAsking(true)}
          >
            {copy.changeAnswer}
          </button>
        </div>
      </>
    );

  return (
    <>
      <h1 className="text-title font-extrabold">{copy.hello(firstName)}</h1>
      <section className="mt-5 rounded-xl bg-band px-6 py-7 text-on-band">
        <Day facts={facts} onBand />
        <div className="mt-7 flex flex-col gap-3">
          <Button
            type="button"
            disabled={pending}
            className={goldButton}
            onClick={() => reply("confirmed")}
          >
            <Check aria-hidden />
            {copy.yes}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            className={onBandButton}
            onClick={() => reply("declined")}
          >
            {copy.no}
          </Button>
        </div>
      </section>
      {error && (
        <div className="mt-4">
          <ErrorText>{error}</ErrorText>
        </div>
      )}
      <p className="mt-5 text-soft">{copy.onlyYours(who)}</p>
    </>
  );
}
