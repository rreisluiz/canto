import { Suspense } from "react";
import type { Metadata } from "next";
import { Loading } from "@/components/Loading";
import { RestrictedNotice } from "@/components/RestrictedNotice";
import { SettingsCard } from "@/components/SettingsCard";
import { getAccess } from "@/lib/auth";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.nav.settings} · ${t.app.name}` };

// Admin · Configurações: the Modelo da Celebração (Slice 3), E-mails
// (Slice 6); the other lists still change by SQL and show "Em breve".
export default function SettingsPage() {
  return (
    <>
      <h1 className="font-display text-[32px] leading-[38px] font-medium">{t.nav.settings}</h1>
      <Suspense fallback={<Loading />}>
        <Settings />
      </Suspense>
    </>
  );
}

async function Settings() {
  const access = await getAccess();
  if (!access.canManage) return <RestrictedNotice title={t.gestao.restrictedLeaders} />;
  if (!access.isAdmin) return <RestrictedNotice title={t.gestao.restrictedAdmin} />;
  return (
    <>
      <p className="-mt-2 text-[15px] leading-[22px] text-stone">{t.settings.intro}</p>
      <ul className="stagger grid gap-3 md:grid-cols-2 2xl:grid-cols-3 [&>li]:grid">
        <li>
          <SettingsCard
            href="/gestao/configuracoes/celebracao"
            title={t.settings.celebration}
            hint={t.settings.celebrationHint}
          />
        </li>
        <li>
          <SettingsCard
            href="/gestao/configuracoes/emails"
            title={t.settings.emails}
            hint={t.settings.emailsHint}
          />
        </li>
        {t.settings.others.map((name) => (
          <li key={name}>
            <article className="flex flex-col items-start gap-1.5 rounded-[12px] border border-hairline bg-paper p-4">
              <h2 className="font-display text-lg leading-6 font-medium text-stone">{name}</h2>
              <span className="inline-flex items-center rounded-[6px] bg-paper-sunk px-2 py-0.5 text-xs leading-4 font-medium text-ink">
                {t.settings.later}
              </span>
            </article>
          </li>
        ))}
      </ul>
    </>
  );
}
