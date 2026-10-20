import { Suspense } from "react";
import type { Metadata } from "next";
import { Loading } from "@/components/Loading";
import { RestrictedNotice } from "@/components/RestrictedNotice";
import { SettingsCard } from "@/components/SettingsCard";
import { getAccess } from "@/lib/auth";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.nav.settings} · ${t.app.name}` };

// Admin · Configurações: the Modelo da Celebração (Slice 3), E-mails
// (Slice 6) and the lists (Slice 7), in two groups; the ministries and
// their positions and Orientações live in Pessoas › Ministérios e grupos.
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

const lists = t.settingsLists.pages;
const groupTitle = "text-xs leading-4 font-semibold tracking-wide text-stone uppercase";

async function Settings() {
  const access = await getAccess();
  if (!access.canManage) return <RestrictedNotice title={t.gestao.restrictedLeaders} />;
  if (!access.isAdmin) return <RestrictedNotice title={t.gestao.restrictedAdmin} />;
  const groups = [
    {
      title: t.settings.community,
      cards: [
        { href: "/gestao/configuracoes/celebracao", title: t.settings.celebration, hint: t.settings.celebrationHint },
        { href: "/gestao/pessoas?aba=ministerios", title: t.settings.teams, hint: t.settings.teamsHint },
        { href: "/gestao/configuracoes/lembretes", title: lists.lembretes.title, hint: lists.lembretes.hint },
        { href: "/gestao/configuracoes/emails", title: t.settings.emails, hint: t.settings.emailsHint },
        { href: "/gestao/configuracoes/armazenamento", title: lists.armazenamento.title, hint: lists.armazenamento.hint },
      ],
    },
    {
      title: t.settings.lists,
      cards: [
        { href: "/gestao/configuracoes/locais", title: lists.locais.title, hint: lists.locais.hint },
        { href: "/gestao/configuracoes/categorias", title: lists.categorias.title, hint: lists.categorias.hint },
        { href: "/gestao/configuracoes/modelos", title: lists.modelos.title, hint: lists.modelos.hint },
        { href: "/gestao/configuracoes/tipos", title: lists.tipos.title, hint: lists.tipos.hint },
        { href: "/gestao/configuracoes/louvor", title: lists.louvor.title, hint: lists.louvor.hint },
      ],
    },
  ];
  return (
    <>
      <p className="-mt-2 text-[15px] leading-[22px] text-stone">{t.settings.intro}</p>
      {groups.map((group) => (
        <section key={group.title} aria-label={group.title} className="flex flex-col gap-2">
          <h2 className={groupTitle}>{group.title}</h2>
          <ul className="stagger grid gap-3 md:grid-cols-2 2xl:grid-cols-3 [&>li]:grid">
            {group.cards.map((card) => (
              <li key={card.href}>
                <SettingsCard {...card} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
