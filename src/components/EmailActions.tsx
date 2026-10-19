"use client";

import { useState, useTransition } from "react";
import { CircleAlert, CircleCheck, RotateCw, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { resendEmail, sendTestEmail } from "@/lib/actions/emails";
import { t } from "@/i18n/pt-BR";

const copy = t.emailsPage;
const secondary =
  "h-11 gap-1.5 border-hairline bg-paper text-[15px] text-ink shadow-none hover:bg-paper-sunk";

/** The answer under a button: an error, or a quiet check. */
function Feedback({ error, done }: { error: string | null; done: string | null }) {
  return (
    <span aria-live="polite" className="text-sm">
      {error ? (
        <span role="alert" className="inline-flex items-center gap-1.5 text-wine">
          <CircleAlert aria-hidden className="size-4" />
          {error}
        </span>
      ) : (
        done && (
          <span role="status" className="inline-flex items-center gap-1.5 text-olive">
            <CircleCheck aria-hidden className="size-4 animate-pop" />
            {done}
          </span>
        )
      )}
    </span>
  );
}

/** "Enviar e-mail de teste para mim" (admin). */
export function SendTestEmailButton() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button
        type="button"
        variant="outline"
        disabled={pending}
        className={secondary}
        onClick={() =>
          startTransition(async () => {
            setDone(null);
            const failed = await sendTestEmail();
            setError(failed);
            if (!failed) setDone(copy.testQueued);
          })
        }
      >
        <Send aria-hidden className="size-4" />
        {pending ? copy.sending : copy.sendTest}
      </Button>
      <Feedback error={error} done={done} />
    </div>
  );
}

/** "Reenviar" on a failed email. */
export function ResendEmailButton({ id }: { id: string }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button
        type="button"
        variant="outline"
        disabled={pending}
        className={secondary}
        onClick={() =>
          startTransition(async () => {
            const failed = await resendEmail(id);
            setError(failed);
            setDone(failed ? null : copy.resent);
          })
        }
      >
        <RotateCw aria-hidden className="size-4" />
        {copy.resend}
      </Button>
      <Feedback error={error} done={done} />
    </div>
  );
}
