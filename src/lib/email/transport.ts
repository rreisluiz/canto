import "server-only";
import nodemailer, { type Transporter } from "nodemailer";

// How emails leave the server (SPEC-6): EMAIL_MODE=log (the default)
// writes them to the console and nothing leaves the computer; smtp sends
// them through the community Gmail (GMAIL_USER + GMAIL_APP_PASSWORD, an app
// password, the same account as Supabase's login codes); fail (dev only)
// refuses every email, to see the outbox retry and give up after 3 tries.
// The password is never logged.

export type EmailMode = "log" | "smtp" | "fail";

export function emailMode(): EmailMode {
  const mode = process.env.EMAIL_MODE;
  return mode === "smtp" || mode === "fail" ? mode : "log";
}

export type OutgoingEmail = { to: string; subject: string; html: string; text: string };

let gmail: Transporter | null = null;

/** Sends one email, or throws with a reason that never includes the password. */
export async function deliver(email: OutgoingEmail): Promise<void> {
  const mode = emailMode();
  if (mode === "log") {
    console.log(`[email:log] → ${email.to} · ${email.subject}\n${email.text}\n[email:log] end`);
    return;
  }
  if (mode === "fail") throw new Error("EMAIL_MODE=fail: refused on purpose (dev test)");

  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) throw new Error("GMAIL_USER or GMAIL_APP_PASSWORD is not set");
  gmail ??= nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user, pass },
  });
  await gmail.sendMail({
    from: { name: "Canto", address: user },
    to: email.to,
    subject: email.subject,
    html: email.html,
    text: email.text,
  });
}
