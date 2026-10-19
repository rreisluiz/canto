import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Loading } from "@/components/Loading";
import { RestrictedNotice } from "@/components/RestrictedNotice";
import { getAccess } from "@/lib/auth";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.nav.settings} · ${t.app.name}` };

// Admin · Configurações (Slice 3): its first real page is the Modelo da
// Celebração; the other lists still change by SQL and show "Em breve".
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
          <article className="relative flex flex-col gap-1 rounded-[12px] border border-hairline bg-paper p-4 pr-11 transition-[background-color,border-color,translate] duration-200 ease-soft hover:-translate-y-0.5 hover:border-stone/40 hover:bg-paper-sunk has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-brass">
            <h2 className="font-display text-lg leading-6 font-medium">
              <Link
                href="/gestao/configuracoes/celebracao"
                className="outline-none after:absolute after:inset-0"
              >
                {t.settings.celebration}
              </Link>
            </h2>
            <p className="text-sm leading-5 text-stone">{t.settings.celebrationHint}</p>
            <ChevronRight
              aria-hidden
              className="absolute top-1/2 right-4 size-5 -translate-y-1/2 text-stone"
            />
          </article>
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
