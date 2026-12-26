"use client";

import { useId, useState } from "react";
import { Clock, Mail } from "lucide-react";
import { ErrorText, Field, Mark, textLink } from "@/components/kit";
import { Sheet } from "@/components/Sheet";
import { ActionButton, useAction } from "@/components/useAction";
import { Button } from "@/components/ui/button";
import { fieldClass, Input } from "@/components/ui/input";
import {
  checkReaderCode,
  deleteMyComment,
  forgetReader,
  saveReader,
  sendComment,
  sendReaderCode,
} from "@/lib/actions/readers";
import { t } from "@/i18n/pt-BR";

const copy = t.publicPages.comments;

/**
 * "Escreva um comentário". Writing is open to all; sending asks who the
 * person is the first time: name, consent, and a code by email.
 */
export function CommentForm({
  textId,
  signedIn,
  name,
  mine,
}: {
  textId: string;
  signedIn: boolean;
  /** The name that shows; null = not chosen yet. */
  name: string | null;
  mine: { id: string; body: string; approved: boolean }[];
}) {
  const id = useId();
  const [body, setBody] = useState("");
  const [asking, setAsking] = useState(false);
  const { pending, error, run } = useAction();
  const send = () => run(() => sendComment({ textId, body }), () => setBody(""));

  return (
    <div>
      {mine.length > 0 && (
        <ul className="mb-6 flex flex-col gap-3">
          {mine.map((comment) => (
            <li key={comment.id} className="rounded-lg bg-sunken px-5 py-4">
              <p className="whitespace-pre-line">{comment.body}</p>
              <p className="mt-2 flex flex-wrap items-center gap-x-5">
                {comment.approved ? (
                  <Mark tone="ok">{copy.visible}</Mark>
                ) : (
                  <Mark tone="warn" icon={Clock}>
                    {copy.waiting}
                  </Mark>
                )}
                <ActionButton size="sm" variant="ghost" action={() => deleteMyComment(comment.id)}>
                  {copy.delete}
                </ActionButton>
              </p>
            </li>
          ))}
        </ul>
      )}
      <form
        className="flex flex-col items-start gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (name) send();
          else setAsking(true);
        }}
      >
        <Field label={copy.write} htmlFor={id} hint={copy.hint} className="w-full">
          <textarea
            id={id}
            required
            rows={4}
            maxLength={1000}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className={fieldClass}
          />
        </Field>
        {error && <ErrorText>{error}</ErrorText>}
        <Button type="submit" disabled={pending}>
          {pending ? t.auth.sending : copy.send}
        </Button>
      </form>
      {name && (
        <p className="mt-4 text-sm text-soft">
          {copy.as(name)}{" "}
          <button type="button" className={textLink} onClick={() => run(forgetReader)}>
            {copy.forget}
          </button>
        </p>
      )}
      <Sheet open={asking} onClose={() => setAsking(false)} title={copy.askTitle} side="ask">
        <WhoAreYou
          signedIn={signedIn}
          onReady={() => {
            setAsking(false);
            send();
          }}
        />
      </Sheet>
    </div>
  );
}

function WhoAreYou({ signedIn, onReady }: { signedIn: boolean; onReady: () => void }) {
  const id = useId();
  const [name, setName] = useState("");
  const [consent, setConsent] = useState(false);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const { pending, error, run } = useAction();

  const submit = () => {
    if (!signedIn && !sent) return run(() => sendReaderCode(email), () => setSent(true));
    run(async () => {
      const failed = signedIn ? null : await checkReaderCode({ email, code });
      return failed ?? (await saveReader({ name, consent }));
    }, onReady);
  };

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <p>{copy.askBody}</p>
      <Field label={copy.name} htmlFor={`${id}-name`}>
        <Input id={`${id}-name`} required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <label className="flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          required
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          className="mt-1 size-5 shrink-0 accent-primary"
        />
        <span>
          {copy.consent}
          <span className="block text-sm text-soft">{copy.consentHint}</span>
        </span>
      </label>
      {!signedIn && (
        <Field label={t.auth.emailLabel} htmlFor={`${id}-email`}>
          <Input id={`${id}-email`} type="email" required readOnly={sent} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
      )}
      {sent && (
        <Field label={t.auth.codeLabel} htmlFor={`${id}-code`} hint={copy.codeSent}>
          <Input id={`${id}-code`} required autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={12} value={code} onChange={(e) => setCode(e.target.value)} />
        </Field>
      )}
      {error && <ErrorText>{error}</ErrorText>}
      <Button type="submit" disabled={pending}>
        {!signedIn && !sent && <Mail aria-hidden />}
        {pending ? t.auth.sending : signedIn || sent ? copy.send : copy.getCode}
      </Button>
    </form>
  );
}
