"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import type { AuthError } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";
import { passwordLoginAllowed } from "./password-login";

export type LoginState = {
  status: "idle" | "sent" | "error";
  /** The step the status belongs to: sending the code or checking it. */
  step?: "send" | "verify";
  message?: string;
  /** What was typed, so the field keeps it after the form resets. */
  email?: string;
};

const emailSchema = z.string().trim().toLowerCase().pipe(z.email());

// The code from the email: digits only (6 by default; Supabase allows up to
// 10). Spaces are dropped, so "123 456" copied from the email still works.
const codeSchema = z
  .string()
  .transform((s) => s.replace(/\s/g, ""))
  .pipe(z.string().regex(/^\d{6,10}$/));

// Answers for an email that has no login. We show the same "code sent"
// message as for a real one, so nobody can test which emails are registered.
const NO_LOGIN_CODES = new Set(["otp_disabled", "signup_disabled", "user_not_found"]);

function isRateLimited(error: AuthError) {
  return error.status === 429 || error.code?.startsWith("over_") === true;
}

/**
 * Login by a one-time code sent by email. The pressed button says the step:
 * "send" emails a code, "verify" checks it and opens the session in this
 * browser (also the iPhone home-screen app, which has its own cookies).
 */
export async function loginWithCode(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const step = formData.get("intent") === "verify" ? "verify" : "send";
  const typed = String(formData.get("email") ?? "");
  const email = emailSchema.safeParse(typed);
  if (!email.success) return { status: "error", step, message: t.auth.invalidEmail, email: typed };

  const supabase = await createClient();

  if (step === "send") {
    // Invite only: never create a login from this form.
    const { error } = await supabase.auth.signInWithOtp({
      email: email.data,
      options: { shouldCreateUser: false },
    });
    if (error && isRateLimited(error)) {
      return { status: "error", step, message: t.auth.tooManyAttempts, email: typed };
    }
    if (error && !NO_LOGIN_CODES.has(error.code ?? "")) {
      return { status: "error", step, message: t.auth.genericError, email: typed };
    }
    return { status: "sent", step, email: typed };
  }

  const code = codeSchema.safeParse(String(formData.get("code") ?? ""));
  if (!code.success) return { status: "error", step, message: t.auth.invalidCode, email: typed };

  // A login code is type "email"; the code in an invite email is "invite".
  let { error } = await supabase.auth.verifyOtp({ email: email.data, token: code.data, type: "email" });
  if (error && !isRateLimited(error)) {
    ({ error } = await supabase.auth.verifyOtp({ email: email.data, token: code.data, type: "invite" }));
  }
  if (error) {
    const message = isRateLimited(error)
      ? t.auth.tooManyAttempts
      : (error.status ?? 500) < 500
        ? t.auth.wrongCode
        : t.auth.genericError;
    return { status: "error", step, message, email: typed };
  }

  redirect("/");
}

const passwordSchema = z.object({
  email: emailSchema,
  password: z.string().min(1),
});

/** Development only: dashboard-created test users log in with a password. */
export async function signInWithPassword(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  // Checked again here: the hidden form alone doesn't stop a direct call.
  if (!passwordLoginAllowed) {
    return { status: "error", message: t.auth.genericError };
  }

  const typed = String(formData.get("email") ?? "");
  const input = passwordSchema.safeParse({ email: typed, password: formData.get("password") });
  if (!input.success) return { status: "error", message: t.auth.wrongPassword, email: typed };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(input.data);
  if (error) {
    const message = isRateLimited(error) ? t.auth.tooManyAttempts : t.auth.wrongPassword;
    return { status: "error", message, email: typed };
  }

  redirect("/");
}
