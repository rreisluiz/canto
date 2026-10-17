"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { AuthError } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";
import { passwordLoginAllowed } from "./password-login";

export type LoginState = {
  status: "idle" | "sent" | "error";
  message?: string;
  /** What was typed, so the field keeps it after the form resets. */
  email?: string;
};

const emailSchema = z.string().trim().toLowerCase().pipe(z.email());

// Answers for an email that has no login. We show the same "link sent"
// message as for a real one, so nobody can test which emails are registered.
const NO_LOGIN_CODES = new Set(["otp_disabled", "signup_disabled", "user_not_found"]);

function isRateLimited(error: AuthError) {
  return error.status === 429 || error.code?.startsWith("over_") === true;
}

export async function sendMagicLink(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const typed = String(formData.get("email") ?? "");
  const email = emailSchema.safeParse(typed);
  if (!email.success) return { status: "error", message: t.auth.invalidEmail, email: typed };

  const h = await headers();
  const origin = h.get("origin") ?? `https://${h.get("host")}`;
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: email.data,
    options: {
      // Invite only: never create a login from this form.
      shouldCreateUser: false,
      emailRedirectTo: `${origin}/auth/callback`,
    },
  });

  if (error && isRateLimited(error)) {
    return { status: "error", message: t.auth.tooManyAttempts, email: typed };
  }
  if (error && !NO_LOGIN_CODES.has(error.code ?? "")) {
    return { status: "error", message: t.auth.genericError, email: typed };
  }
  return { status: "sent", email: typed };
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
