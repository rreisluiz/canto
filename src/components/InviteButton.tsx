"use client";

import { useState, useTransition } from "react";
import { CircleAlert, CircleCheck, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { invitePerson, type InviteResult } from "@/lib/actions/invites";
import { t } from "@/i18n/pt-BR";

const { invite } = t.people;
const secondary =
  "h-11 border-hairline bg-paper text-[15px] text-ink shadow-none hover:bg-paper-sunk";

/**
 * "Convidar para o app" (no login yet) or "Reenviar convite" (invited,
 * never signed in), for the admin and the person's ministry leaders. Says
 * "Convite enviado para …" once sent.
 */
export function InviteButton({ personId, resend }: { personId: string; resend: boolean }) {
  const [result, setResult] = useState<InviteResult | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        type="button"
        variant="outline"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            setResult(null);
            setResult(await invitePerson({ personId }));
          })
        }
        className={secondary}
      >
        <Send aria-hidden />
        {pending ? invite.sending : resend ? invite.resend : invite.send}
      </Button>
      {result?.status === "sent" && (
        <p role="status" className="flex items-start gap-1.5 text-sm leading-5 text-olive">
          <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 animate-pop" />
          {invite.sent(result.email)}
        </p>
      )}
      {result?.status === "error" && (
        <p role="alert" className="flex items-start gap-1.5 text-sm leading-5 text-wine">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {result.message}
        </p>
      )}
    </div>
  );
}
