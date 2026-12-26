import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  Bell,
  CalendarDays,
  ChevronRight,
  Database,
  Globe,
  ListOrdered,
  Mail,
  MapPin,
  Music,
  Tag,
  type LucideIcon,
} from "lucide-react";
import { PageHead, SectionTitle } from "@/components/kit";
import { Loading } from "@/components/Loading";
import { EpopeiaMark } from "@/components/Logo";
import { RestrictedNotice } from "@/components/RestrictedNotice";
import { getAccess } from "@/lib/auth";
import { canConfigure, type ConfigPart } from "@/lib/domain/access";
import { t } from "@/i18n/pt-BR";

const copy = t.settings;
const lists = t.settingsLists.pages;

export const metadata: Metadata = { title: `${t.nav.settings} · ${t.app.name}` };

type Entry = {
  part: ConfigPart;
  slug: string;
  /** Null = the Canto's own symbol. */
  icon: LucideIcon | null;
  title: string;
  hint: string;
};

const GROUPS: { title: string; entries: Entry[] }[] = [
  {
    title: copy.groups.celebration,
    entries: [
      { part: "templates", slug: "celebracao", icon: null, title: t.template.title, hint: copy.celebrationHint },
      { part: "templates", slug: "modelos", icon: ListOrdered, title: lists.modelos.title, hint: lists.modelos.hint },
      { part: "lists", slug: "tipos", icon: Tag, title: lists.tipos.title, hint: lists.tipos.hint },
      { part: "lists", slug: "louvor", icon: Music, title: lists.louvor.title, hint: lists.louvor.hint },
    ],
  },
  {
    title: copy.groups.agenda,
    entries: [
      { part: "lists", slug: "locais", icon: MapPin, title: lists.locais.title, hint: lists.locais.hint },
      { part: "lists", slug: "categorias", icon: CalendarDays, title: lists.categorias.title, hint: lists.categorias.hint },
    ],
  },
  {
    title: copy.groups.app,
    entries: [
      { part: "texts", slug: "textos", icon: Globe, title: t.siteTexts.title, hint: t.siteTexts.hint },
      { part: "reminders", slug: "lembretes", icon: Bell, title: lists.lembretes.title, hint: lists.lembretes.hint },
      { part: "system", slug: "emails", icon: Mail, title: t.emailsPage.title, hint: copy.emailsHint },
      { part: "system", slug: "armazenamento", icon: Database, title: lists.armazenamento.title, hint: lists.armazenamento.hint },
    ],
  },
];

// Configurações: what each person may configure, nothing else. The director
// sees the community's part; the system's stays with the technical admin
// (`canConfigure`).
export default function SettingsPage() {
  return (
    <>
      <PageHead title={t.nav.settings} />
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
  const groups = GROUPS.map((group) => ({
    ...group,
    entries: group.entries.filter((entry) => canConfigure(access, entry.part)),
  })).filter((group) => group.entries.length > 0);

  return (
    <div className="flex flex-col gap-10">
      {groups.map((group) => (
        <section key={group.title}>
          <SectionTitle className="mb-3">{group.title}</SectionTitle>
          <ul className="grid gap-x-10 border-b border-line md:grid-cols-2">
            {group.entries.map(({ slug, icon: Icon, title, hint }) => (
              <li
                key={slug}
                className="relative flex items-center gap-4 border-t border-line py-4 hover:bg-sunken/60"
              >
                <span className="grid size-12 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
                  {Icon ? (
                    <Icon aria-hidden className="size-6" />
                  ) : (
                    <EpopeiaMark className="h-6 w-6" />
                  )}
                </span>
                <span className="min-w-0 grow">
                  <Link
                    href={`/gestao/configuracoes/${slug}`}
                    className="font-extrabold after:absolute after:inset-0"
                  >
                    {title}
                  </Link>
                  <span className="block text-sm text-soft">{hint}</span>
                </span>
                <ChevronRight aria-hidden className="size-5 shrink-0 text-soft" />
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="text-soft">
        {copy.peopleNote}{" "}
        <Link
          href="/gestao/pessoas"
          className="font-bold text-primary underline decoration-1 underline-offset-4"
        >
          {t.people.title}
        </Link>
        .{!access.isSystem && ` ${copy.directorNote}`}
      </p>
    </div>
  );
}
