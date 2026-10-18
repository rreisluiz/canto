"use client";

import { useActionState, useId, type KeyboardEvent } from "react";
import { useFormStatus } from "react-dom";
import { CircleAlert, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { t } from "@/i18n/pt-BR";
import { loginWithCode, signInWithPassword, type LoginState } from "./actions";

const idle: LoginState = { status: "idle" };

function ErrorLine({ id, message }: { id: string; message: string }) {
  return (
    <p id={id} role="alert" className="flex items-start gap-1.5 text-sm text-wine">
      <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
      {message}
    </p>
  );
}

/** A submit button for one step; only the pressed one says "Enviando…". */
function StepButton({
  intent,
  label,
  pendingLabel,
  primary,
}: {
  intent: "send" | "verify";
  label: string;
  pendingLabel: string;
  primary: boolean;
}) {
  const { pending, data } = useFormStatus();
  const mine = pending && data?.get("intent") === intent;
  return (
    <Button
      type="submit"
      name="intent"
      value={intent}
      variant={primary ? "default" : "outline"}
      disabled={pending}
      className={primary ? "h-11 w-full text-[15px]" : "h-11 w-full bg-paper text-[15px] shadow-none"}
    >
      {mine ? pendingLabel : label}
    </Button>
  );
}

// Enter in the code field checks the code. Without this it would press the
// form's first button, which can be "Enviar código" and replace the code.
function verifyOnEnter(event: KeyboardEvent<HTMLInputElement>) {
  if (event.key !== "Enter") return;
  event.preventDefault();
  const form = event.currentTarget.form;
  const verify = form?.querySelector<HTMLButtonElement>('button[value="verify"]');
  if (form && verify) form.requestSubmit(verify);
}

/**
 * Login with a one-time code from the email: type the email, "Enviar código",
 * then type the code. "Já tenho um código" skips the first step (an invite
 * email, or the app was reloaded while the person read the email).
 */
export function CodeLoginForm() {
  const [state, action] = useActionState(loginWithCode, idle);
  const id = useId();
  const codeStep = state.status === "sent" || state.step === "verify";
  const error = state.status === "error" ? state.message : undefined;
  const emailError = state.step === "send" ? error : undefined;
  const codeError = state.step === "verify" ? error : undefined;

  const codeField = (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={`${id}-code`}>{t.auth.codeLabel}</Label>
      <Input
        id={`${id}-code`}
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={12}
        autoFocus={codeStep}
        onKeyDown={verifyOnEnter}
        aria-invalid={codeError ? true : undefined}
        aria-describedby={codeError ? `${id}-code-error` : undefined}
        className="tabular h-11 bg-paper text-[18px] tracking-[0.2em]"
      />
      {codeError && <ErrorLine id={`${id}-code-error`} message={codeError} />}
    </div>
  );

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
          aria-invalid={emailError ? true : undefined}
          aria-describedby={emailError ? `${id}-email-error` : undefined}
          className="h-11 bg-paper"
        />
        {emailError && <ErrorLine id={`${id}-email-error`} message={emailError} />}
      </div>

      {codeStep ? (
        <>
          {state.status === "sent" && (
            <div role="status" className="flex items-start gap-2 rounded-[8px] bg-olive-tint px-3 py-2">
              <MailCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-olive" />
              <div className="text-sm">
                <p className="font-medium text-olive">{t.auth.codeSent}</p>
                <p className="mt-1 text-stone">{t.auth.codeNotArrived}</p>
              </div>
            </div>
          )}
          {codeField}
          <StepButton intent="verify" label={t.auth.signIn} pendingLabel={t.auth.signingIn} primary />
          <StepButton intent="send" label={t.auth.sendAnother} pendingLabel={t.auth.sending} primary={false} />
        </>
      ) : (
        <>
          <StepButton intent="send" label={t.auth.sendCode} pendingLabel={t.auth.sending} primary />
          <details className="rounded-[8px] border border-hairline">
            <summary className="flex min-h-11 cursor-pointer items-center px-3 text-sm font-medium text-stone">
              {t.auth.haveCode}
            </summary>
            <div className="flex flex-col gap-3 border-t border-hairline p-3">
              {codeField}
              <StepButton intent="verify" label={t.auth.signIn} pendingLabel={t.auth.signingIn} primary={false} />
            </div>
          </details>
        </>
      )}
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
