import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { PlainPage } from "@/components/PlainPage";
import { t } from "@/i18n/pt-BR";
import { CodeLoginForm, PasswordForm } from "./LoginForms";
import { passwordLoginAllowed } from "./password-login";

export const metadata: Metadata = { title: `${t.auth.title} · ${t.app.name}` };

export default function LoginPage() {
  return (
    <PlainPage line={t.auth.line}>
          <div>
            <h1 className="font-extrabold text-title ">{t.auth.title}</h1>
            <p className="mt-2 text-base text-soft">{t.auth.intro}</p>
          </div>
          <CodeLoginForm />
          {passwordLoginAllowed && <PasswordForm />}
        <Link
          href="/agenda"
          className="mt-4 inline-flex min-h-11 items-center gap-2 text-base font-medium text-ink underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-gold"
        >
          <CalendarDays aria-hidden className="size-4 text-soft" />
          {t.auth.publicAgenda}
        </Link>
    </PlainPage>
  );
}
