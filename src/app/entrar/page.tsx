import { Suspense } from "react";
import type { Metadata } from "next";
import { t } from "@/i18n/pt-BR";
import { LinkExpiredNotice, MagicLinkForm, PasswordForm } from "./LoginForms";

export const metadata: Metadata = { title: `${t.auth.title} · ${t.app.name}` };

const allowPassword = process.env.NEXT_PUBLIC_ALLOW_PASSWORD_LOGIN === "true";

export default function LoginPage() {
  return (
    <main className="mx-auto w-full max-w-[640px] flex-1 px-4 py-6">
      <section className="flex flex-col gap-4 rounded-[12px] border border-hairline bg-paper p-4">
        <div>
          <h1 className="font-display text-[32px] leading-[38px] font-medium">{t.auth.title}</h1>
          <p className="mt-2 text-[15px] leading-[22px] text-stone">{t.auth.intro}</p>
        </div>
        {/* Reads ?erro=, which is only known at request time. */}
        <Suspense fallback={null}>
          <LinkExpiredNotice />
        </Suspense>
        <MagicLinkForm />
        {allowPassword && <PasswordForm />}
      </section>
    </main>
  );
}
