"use client";

import { useActionState, useId } from "react";
import { useSearchParams } from "next/navigation";
import { CircleAlert, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { t } from "@/i18n/pt-BR";
import { sendMagicLink, signInWithPassword, type LoginState } from "./actions";

const idle: LoginState = { status: "idle" };

function ErrorLine({ id, message }: { id: string; message: string }) {
  return (
    <p id={id} role="alert" className="flex items-start gap-1.5 text-sm text-wine">
      <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
      {message}
    </p>
  );
}

/** Shown when /auth/callback sends the user back because the link failed. */
export function LinkExpiredNotice() {
  const searchParams = useSearchParams();
  if (searchParams.get("erro") !== "link") return null;
  return (
    <p className="flex items-start gap-2 rounded-[8px] bg-amber-tint px-3 py-2 text-sm text-amber">
      <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
      {t.auth.linkExpired}
    </p>
  );
}

export function MagicLinkForm() {
  const [state, action, pending] = useActionState(sendMagicLink, idle);
  const id = useId();
  const error = state.status === "error" ? state.message : undefined;

  return (
    <form action={action} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-email`}>{t.auth.emailLabel}</Label>
        <Input
          id={`${id}-email`}
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          placeholder={t.auth.emailPlaceholder}
          defaultValue={state.email}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="h-11 bg-paper"
        />
      </div>
      {error && <ErrorLine id={`${id}-error`} message={error} />}
      {state.status === "sent" && (
        <div role="status" className="flex items-start gap-2 rounded-[8px] bg-olive-tint px-3 py-2">
          <MailCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-olive" />
          <div className="text-sm">
            <p className="font-medium text-olive">{t.auth.linkSent}</p>
            <p className="mt-1 text-stone">{t.auth.linkNotArrived}</p>
          </div>
        </div>
      )}
      <Button type="submit" disabled={pending} className="h-11 w-full text-[15px]">
        {pending ? t.auth.sending : t.auth.sendLink}
      </Button>
    </form>
  );
}

/** Development only: shown when `passwordLoginAllowed` (never in production builds). */
export function PasswordForm() {
  const [state, action, pending] = useActionState(signInWithPassword, idle);
  const id = useId();
  const error = state.status === "error" ? state.message : undefined;

  return (
    <details className="group rounded-[8px] border border-hairline" open={!!error}>
      <summary className="flex min-h-11 cursor-pointer items-center px-3 text-sm font-medium text-stone">
        {t.auth.passwordToggle}
      </summary>
      <form action={action} className="flex flex-col gap-3 border-t border-hairline p-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${id}-email`}>{t.auth.emailLabel}</Label>
          <Input
            id={`${id}-email`}
            name="email"
            type="email"
            autoComplete="username"
            required
            defaultValue={state.email}
            className="h-11 bg-paper"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${id}-password`}>{t.auth.passwordLabel}</Label>
          <Input
            id={`${id}-password`}
            name="password"
            type="password"
            autoComplete="current-password"
            required
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
            className="h-11 bg-paper"
          />
        </div>
        {error && <ErrorLine id={`${id}-error`} message={error} />}
        <Button
          type="submit"
          variant="outline"
          disabled={pending}
          className="h-11 w-full bg-paper text-[15px] shadow-none"
        >
          {pending ? t.auth.signingIn : t.auth.signIn}
        </Button>
      </form>
    </details>
  );
}
