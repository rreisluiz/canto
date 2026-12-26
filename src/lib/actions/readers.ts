"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { PUBLIC_TEXTS_TAG } from "@/lib/queries/tags";
import { createPublicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";

const copy = t.publicPages;

// What a visitor may write: a private message (no login), and a comment
// (signed in by a code sent by email, shown only after someone approves).

const message = z.object({
  slug: z.string().max(80),
  name: z.string().trim().min(1).max(80),
  contact: z.string().trim().max(120),
  body: z.string().trim().min(1).max(2000),
  /** A field people don't see: whoever fills it is a robot. */
  website: z.string().max(200),
});

/** "Escrever para Débora": reaches only Comunicação. */
export async function sendReaderMessage(raw: z.input<typeof message>): Promise<string | null> {
  const parsed = message.safeParse(raw);
  if (!parsed.success) return copy.message.missing;
  const { slug, name, contact, body, website } = parsed.data;
  if (website) return null;
  const { data, error } = await createPublicClient().rpc("send_reader_message", {
    about: slug,
    who: name,
    contact,
    message: body,
  });
  return error || !data ? t.kit.failed : null;
}

const email = z.string().trim().toLowerCase().pipe(z.email());

/** Emails a code; it creates the login of someone who comments for the first time. */
export async function sendReaderCode(raw: string): Promise<string | null> {
  const parsed = email.safeParse(raw);
  if (!parsed.success) return t.auth.invalidEmail;
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data,
    options: { shouldCreateUser: true },
  });
  if (!error) return null;
  return error.status === 429 ? t.auth.tooManyAttempts : copy.comments.noSignUp;
}

const signIn = z.object({
  email,
  code: z
    .string()
    .transform((s) => s.replace(/\s/g, ""))
    .pipe(z.string().regex(/^\d{6,10}$/)),
});

export async function checkReaderCode(raw: z.input<typeof signIn>): Promise<string | null> {
  const parsed = signIn.safeParse(raw);
  if (!parsed.success) return t.auth.invalidCode;
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({
    email: parsed.data.email,
    token: parsed.data.code,
    type: "email",
  });
  if (error) return error.status === 429 ? t.auth.tooManyAttempts : t.auth.wrongCode;
  refresh();
  return null;
}

/** The name that shows, and the consent to show it: kept with its date (LGPD). */
export async function saveReader(raw: { name: string; consent: boolean }): Promise<string | null> {
  const parsed = z
    .object({ name: z.string().trim().min(1).max(60), consent: z.literal(true) })
    .safeParse(raw);
  if (!parsed.success) return copy.comments.needConsent;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return copy.comments.signInFirst;
  const { error } = await supabase
    .from("readers")
    .upsert({ user_id: data.claims.sub, name: parsed.data.name });
  if (error) return t.kit.failed;
  refresh();
  return null;
}

export async function sendComment(raw: { textId: string; body: string }): Promise<string | null> {
  const parsed = z
    .object({ textId: z.uuid(), body: z.string().trim().min(1).max(1000) })
    .safeParse(raw);
  if (!parsed.success) return copy.comments.empty;
  const supabase = await createClient();
  const { error } = await supabase
    .from("reader_comments")
    .insert({ text_id: parsed.data.textId, body: parsed.data.body });
  if (error) return t.kit.failed;
  refresh();
  return null;
}

/** "Apagar": my own comment, any time. */
export async function deleteMyComment(id: string): Promise<string | null> {
  if (!z.uuid().safeParse(id).success) return t.kit.failed;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return copy.comments.signInFirst;
  const { error } = await supabase
    .from("reader_comments")
    .delete()
    .eq("id", id)
    .eq("user_id", data.claims.sub);
  if (error) return t.kit.failed;
  updateTag(PUBLIC_TEXTS_TAG);
  refresh();
  return null;
}

/** "Apagar meu nome e meus comentários": everything a reader left here (cascade). */
export async function forgetReader(): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return copy.comments.signInFirst;
  const { error } = await supabase.from("readers").delete().eq("user_id", data.claims.sub);
  if (error) return t.kit.failed;
  updateTag(PUBLIC_TEXTS_TAG);
  refresh();
  return null;
}
