import type { Metadata } from "next";
import { AppHeader } from "@/components/AppHeader";
import { t } from "@/i18n/pt-BR";
import { CodeLoginForm, PasswordForm } from "./LoginForms";
import { passwordLoginAllowed } from "./password-login";

export const metadata: Metadata = { title: `${t.auth.title} · ${t.app.name}` };

export default function LoginPage() {
  return (
    <>
      <AppHeader />
      <main className="mx-auto w-full max-w-[640px] flex-1 px-4 py-6">
        <section className="flex flex-col gap-4 rounded-[12px] border border-hairline bg-paper p-4">
          <div>
            <h1 className="font-display text-[32px] leading-[38px] font-medium">{t.auth.title}</h1>
            <p className="mt-2 text-[15px] leading-[22px] text-stone">{t.auth.intro}</p>
          </div>
          <CodeLoginForm />
          {passwordLoginAllowed && <PasswordForm />}
        </section>
      </main>
    </>
  );
}
